import os
import json
import time
import base64
import sqlite3
import asyncio
import hashlib
import secrets
from datetime import datetime, timedelta
from collections import defaultdict
from typing import List
from fastapi import FastAPI, HTTPException, Depends, Header, Request, Query, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel
from ollama import Client, AsyncClient, chat as ollama_chat
import httpx
import requests
import bcrypt
from dotenv import load_dotenv
from google import genai

load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))
gemini_client = genai.Client(api_key=os.environ.get('GEMINI_API_KEY'))

DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

def parse_cors_origins() -> List[str]:
    raw_origins = os.environ.get("CORS_ALLOWED_ORIGINS", "").strip()
    if raw_origins:
        parsed = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
        if parsed:
            return parsed
    return DEFAULT_CORS_ORIGINS

def parse_session_ttl_hours() -> int:
    raw_ttl = os.environ.get("SESSION_TTL_HOURS", "168").strip()
    try:
        ttl = int(raw_ttl)
    except ValueError:
        ttl = 168
    return max(1, min(ttl, 24 * 30))

CORS_ALLOWED_ORIGINS = parse_cors_origins()
SESSION_TTL_HOURS = parse_session_ttl_hours()
SESSION_TTL_SQLITE_MODIFIER = f"+{SESSION_TTL_HOURS} hours"

app = FastAPI(title="AI Creative Studio - Backend")

# Enable CORS (Completely open for reliability)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Rate Limiting ──────────────────────────────────────────────────────
RATE_LIMIT_WINDOW = 60  # seconds
RATE_LIMIT_MAX = 500     # max requests per window per IP
rate_limit_store = defaultdict(list)

@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    if request.url.path.startswith("/api/"):
        client_ip = request.client.host
        now = time.time()
        # Clean old entries
        rate_limit_store[client_ip] = [
            t for t in rate_limit_store[client_ip] if now - t < RATE_LIMIT_WINDOW
        ]
        if len(rate_limit_store[client_ip]) >= RATE_LIMIT_MAX:
            request_origin = request.headers.get("origin")
            cors_origin = request_origin if request_origin in CORS_ALLOWED_ORIGINS else None
            error_headers = {"Access-Control-Allow-Origin": cors_origin} if cors_origin else {}
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded. Please wait before making more requests."},
                headers=error_headers
            )
        rate_limit_store[client_ip].append(now)
    return await call_next(request)

# ── SQLite Database ────────────────────────────────────────────────────
if os.environ.get("VERCEL"):
    DB_PATH = "/tmp/studio.db"
else:
    DB_PATH = os.path.join(os.path.dirname(__file__), "studio.db")

def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    c.execute("""
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            expires_at TIMESTAMP DEFAULT NULL,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    """)

    try:
        c.execute("ALTER TABLE sessions ADD COLUMN expires_at TIMESTAMP DEFAULT NULL")
    except sqlite3.OperationalError:
        pass # Column might already exist
    
    c.execute(
        "UPDATE sessions SET expires_at = datetime(COALESCE(created_at, CURRENT_TIMESTAMP), ?) WHERE expires_at IS NULL",
        (SESSION_TTL_SQLITE_MODIFIER,)
    )
    
    try:
        c.execute("ALTER TABLE generations ADD COLUMN user_id INTEGER DEFAULT NULL")
    except sqlite3.OperationalError:
        pass # Column might already exist
        
    try:
        c.execute("ALTER TABLE generations ADD COLUMN diagram TEXT DEFAULT NULL")
    except sqlite3.OperationalError:
        pass # Column might already exist

    try:
        c.execute("ALTER TABLE generations ADD COLUMN batch_id TEXT DEFAULT NULL")
    except sqlite3.OperationalError:
        pass # Column might already exist

    c.execute("""
        CREATE TABLE IF NOT EXISTS generations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            template TEXT NOT NULL,
            topic TEXT NOT NULL,
            tone TEXT DEFAULT 'Professional',
            audience TEXT DEFAULT '',
            identity TEXT DEFAULT '',
            content TEXT,
            image_url TEXT,
            image_prompt TEXT,
            seo_data TEXT,
            diagram TEXT,
            batch_id TEXT,
            frames TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()

init_db()

def save_generation(template, topic, tone, audience, identity, content, image_url, image_prompt, seo_data, user_id=None, diagram=None, batch_id=None, frames=None):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        INSERT INTO generations (template, topic, tone, audience, identity, content, image_url, image_prompt, seo_data, user_id, diagram, batch_id, frames)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (template, topic, tone, audience, identity, content, image_url, image_prompt, json.dumps(seo_data), user_id, diagram, batch_id, json.dumps(frames) if frames else None))
    gen_id = c.lastrowid
    conn.commit()
    conn.close()
    return gen_id

def get_generations(user_id=None, limit=20):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    if user_id:
        c.execute("SELECT * FROM generations WHERE user_id = ? ORDER BY created_at DESC LIMIT ?", (user_id, limit))
    else:
        # For legacy compatibility or general history if not logged in
        c.execute("SELECT * FROM generations ORDER BY created_at DESC LIMIT ?", (limit,))
    rows = [dict(r) for r in c.fetchall()]
    conn.close()
    for r in rows:
        if r.get("seo_data"):
            try:
                r["seo_data"] = json.loads(r["seo_data"])
            except:
                pass
        if r.get("frames"):
            try:
                r["frames"] = json.loads(r["frames"])
            except:
                r["frames"] = []
        else:
            r["frames"] = []
    return rows

# ── Models ─────────────────────────────────────────────────────────────
class GenerateRequest(BaseModel):
    template: str
    topic: str
    tone: str = "Professional"
    audience: str = ""
    identity: str = ""
    needs_image: bool = False
    needs_diagram: bool = False

class BatchGenerateRequest(BaseModel):
    template: str
    topics: List[str]
    tone: str = "Professional"
    audience: str = ""
    identity: str = ""
    needs_image: bool = False
    needs_diagram: bool = False
    max_concurrency: int = 3

class MultiTemplateGenerateRequest(BaseModel):
    templates: List[str]
    topic: str
    tone: str = "Professional"
    audience: str = ""
    identity: str = ""
    needs_image: bool = False
    needs_diagram: bool = False
    max_concurrency: int = 3

class EditRequest(BaseModel):
    text: str
    instruction: str
    tone: str = "Professional"

class RegisterRequest(BaseModel):
    username: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str

def build_session_expiry() -> str:
    expires_at = datetime.utcnow() + timedelta(hours=SESSION_TTL_HOURS)
    return expires_at.strftime("%Y-%m-%d %H:%M:%S")

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(password: str, password_hash: str):
    if not password_hash:
        return False, False
    # Current format: bcrypt
    if password_hash.startswith("$2a$") or password_hash.startswith("$2b$") or password_hash.startswith("$2y$"):
        try:
            return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8")), False
        except ValueError:
            return False, False
    # Legacy format fallback: unsalted SHA-256
    legacy_hash = hashlib.sha256(password.encode("utf-8")).hexdigest()
    return secrets.compare_digest(legacy_hash, password_hash), True

def extract_content(res):
    if isinstance(res, dict):
        return res.get('message', {}).get('content', '')
    if hasattr(res, 'message'):
        return getattr(res.message, 'content', '')
    return ""

def get_current_user(request: Request):
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None
    token = auth_header.split(" ")[1]
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute(
        "SELECT users.id, users.username, sessions.expires_at "
        "FROM sessions JOIN users ON sessions.user_id = users.id "
        "WHERE sessions.token = ?",
        (token,)
    )
    user = c.fetchone()
    if not user:
        conn.close()
        return None

    expires_at = user[2]
    if not expires_at:
        expires_at = build_session_expiry()
        c.execute("UPDATE sessions SET expires_at = ? WHERE token = ?", (expires_at, token))
        conn.commit()

    try:
        expiry_dt = datetime.strptime(expires_at, "%Y-%m-%d %H:%M:%S")
    except ValueError:
        c.execute("DELETE FROM sessions WHERE token = ?", (token,))
        conn.commit()
        conn.close()
        return None

    if datetime.utcnow() >= expiry_dt:
        c.execute("DELETE FROM sessions WHERE token = ?", (token,))
        conn.commit()
        conn.close()
        return None

    conn.close()
    if user:
         return {"id": user[0], "username": user[1]}
    return None

# ── Template Prompts ───────────────────────────────────────────────────
def build_prompt(req: GenerateRequest) -> str:
    brand_context = f"Tone: {req.tone}. Audience: {req.audience}. Brand Identity: {req.identity}."

    if req.template == "linkedin":
        return f"""Write a highly engaging, thought-leadership LinkedIn post about: {req.topic}.

Context for Brand Voice: {brand_context}

Follow this EXACT structure:
1. HOOK: A short, punchy opening sentence to stop the scroll.
2. CONTEXT: 1-2 sentences setting up the topic.
3. INSIGHTS: 3-5 bullet points (use emojis), providing actionable value.
4. CONCLUSION: A strong closing thought.
5. CALL TO ACTION: A question to drive comments.
6. HASHTAGS: 3-5 relevant hashtags at the bottom.

Keep the tone {req.tone}. Use line breaks between sections. Do not use markdown section headers like 'HOOK:' or 'CONTEXT:' in the final output, just write the content natively."""

    elif req.template == "email":  # Blog Intro
        return f"""Write a sophisticated Blog Intro about: {req.topic}.

Context for Brand Voice: {brand_context}

Write exactly two paragraphs.
Paragraph 1: The Hook (start with a captivating opening sentence).
Paragraph 2: The Thesis (exploring the future implications).

Maintain a {req.tone} tone throughout. Do not include a title or markdown formatting. Just raw text paragraphs separated by a newline."""

    elif req.template == "ad_copy":
        return f"""Write a compelling, high-impact Ad Copy about: {req.topic}.

Context for Brand Voice: {brand_context}

Follow this EXACT structure:
1. HEADLINE: A bold, attention-grabbing one-liner that creates excitement.
2. PROBLEM STATEMENT: 2-3 sentences describing the pain point this product solves.
3. SOLUTION REVEAL: Introduce the product with enthusiasm and clarity. 2-3 sentences about what it does and why it matters.
4. KEY FEATURES: 4-5 bullet points highlighting the standout features. Use emojis for visual appeal.
5. SOCIAL PROOF: A short testimonial quote or stat that builds credibility.
6. CALL TO ACTION: A clear, urgent next step (e.g., "Join the waitlist", "Pre-order now").
7. CLOSING TAGLINE: A memorable brand-aligned phrase.

Keep the tone {req.tone}. Write naturally without using section labels in the output. Separate sections with line breaks."""

    elif req.template == "brand":
        return f"""Write a professional, engaging marketing email about: {req.topic}.

Context for Brand Voice: {brand_context}

IMPORTANT: Follow this EXACT output format:

Line 1: Write ONLY a compelling email subject line (do NOT prefix it with "Subject:" — just write the subject text directly).

Then leave one blank line.

Then write the full email body following this structure:
1. GREETING: A warm, personalized opening (e.g. "Hi [Name]," or "Dear valued customer,").
2. OPENING HOOK: 1-2 sentences that immediately capture attention and relate to the recipient.
3. VALUE PROPOSITION: 2-3 sentences explaining the core message, offer, or announcement.
4. KEY DETAILS: 3-4 bullet points (use • character) with specific benefits, features, or action items.
5. URGENCY/SCARCITY: A sentence creating a sense of timeliness ("Limited spots available", "Offer ends Friday").
6. CALL TO ACTION: A clear, single action you want the reader to take. Format it as a standalone line.
7. WARM SIGN-OFF: A professional but friendly closing with signature block (e.g. "Warm regards,\\nYour Name\\nTitle | Company").

Keep the tone {req.tone}. Write naturally as a real email — no section labels, no markdown, no asterisks, no bold.
Use line breaks between paragraphs. The output should look like a polished, ready-to-send email."""

    elif req.template == "video":
        return f"""Write a high-energy, cinematic 4-scene video advertisement script for: {req.topic}.

Context for Brand Voice: {brand_context}

For each of the 4 scenes, provide:
- SCENE TITLE: A short name for the scene.
- VISUAL: A vivid description of what is happening on screen.
- TEXT OVERLAY: A punchy 3-5 word text overlay for the scene.

Keep the tone {req.tone}. Output each scene clearly. Do not use markdown headers, just text blocks."""

    else:
        return f"Write engaging text about: {req.topic} in a {req.tone} tone for an audience of {req.audience}."

async def fetch_napkin_visual(topic: str):
    api_key = os.environ.get("NAPKIN_API_KEY")
    url = "https://api.napkin.ai/v1/visual"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    payload = {"format": "svg", "content": topic}
    async with httpx.AsyncClient() as http_client:
        try:
            response = await http_client.post(url, headers=headers, json=payload, timeout=20)
            if response.status_code in [200, 201]:
                data = response.json()
                req_id = data.get('id') or data.get('request_id')
                status_url = f"https://api.napkin.ai/v1/visual/{req_id}/status"
                for _ in range(15):
                    await asyncio.sleep(2)
                    status_resp = await http_client.get(status_url, headers=headers)
                    s_data = status_resp.json()
                    if s_data.get("status") == "completed":
                        files = s_data.get("generated_files", [])
                        if files:
                            file_url = files[0]["url"]
                            img_resp = await http_client.get(file_url, headers=headers)
                            img_str = base64.b64encode(img_resp.content).decode("utf-8")
                            return f"data:image/svg+xml;base64,{img_str}"
                        break
        except Exception as e:
            print(f"Napkin AI error: {e}")
    return ""

# ── Endpoints ──────────────────────────────────────────────────────────

@app.post("/api/register")
def register(req: RegisterRequest):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    try:
        c.execute("INSERT INTO users (username, password_hash) VALUES (?, ?)", (req.username, hash_password(req.password)))
        user_id = c.lastrowid
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(status_code=400, detail="Username already exists")
    
    token = secrets.token_hex(32)
    c.execute(
        "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
        (token, user_id, build_session_expiry())
    )
    conn.commit()
    conn.close()
    return {"token": token, "username": req.username}

@app.post("/api/login")
def login(req: LoginRequest):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT id, password_hash, username FROM users WHERE username = ?", (req.username,))
    user = c.fetchone()
    if not user:
        conn.close()
        raise HTTPException(status_code=401, detail="Invalid username or password")

    is_valid, used_legacy_hash = verify_password(req.password, user[1])
    if not is_valid:
        conn.close()
        raise HTTPException(status_code=401, detail="Invalid username or password")

    # Upgrade legacy SHA-256 hashes to bcrypt on successful login.
    if used_legacy_hash:
        c.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(req.password), user[0]))
    
    token = secrets.token_hex(32)
    c.execute(
        "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
        (token, user[0], build_session_expiry())
    )
    conn.commit()
    conn.close()
    return {"token": token, "username": user[2]}

@app.get("/api/me")
def get_me(request: Request):
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not logged in")
    # Enrich with profile data
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT created_at FROM users WHERE id = ?", (user["id"],))
    row = c.fetchone()
    created_at = row[0] if row else None
    c.execute("SELECT COUNT(*) FROM generations WHERE user_id = ?", (user["id"],))
    total_generations = c.fetchone()[0]
    c.execute("SELECT template, COUNT(*) as cnt FROM generations WHERE user_id = ? GROUP BY template ORDER BY cnt DESC LIMIT 5", (user["id"],))
    recent_templates = [{"template": r[0], "count": r[1]} for r in c.fetchall()]
    conn.close()
    return {
        "id": user["id"],
        "username": user["username"],
        "created_at": created_at,
        "total_generations": total_generations,
        "recent_templates": recent_templates,
    }

async def run_generation(req: GenerateRequest, user_id=None, batch_id=None):
    o_async = AsyncClient(
        host="https://ollama.com",
        headers={'Authorization': f"Bearer {os.environ.get('OLLAMA_API_KEY', '').strip()}"}
    )
    prompt = build_prompt(req)

    # ── 1. Parallel Generation of Content and Image Prompts ────────────────
    print(f"Starting parallel generation for {req.template}...")
    tasks = [
        o_async.chat(model='gemma3:4b-cloud', messages=[{'role': 'user', 'content': prompt}])
    ]

    if req.needs_diagram and (req.template == "linkedin" or req.template == "email"):
        tasks.append(fetch_napkin_visual(req.topic))

    if req.template == "video":
        storyboard_instruction = f"""Based on the following topic: "{req.topic}", write 4 distinct image generation prompts for a cinematic video ad storyboard.
        Each prompt should describe a single frame that tells a story:
        Frame 1: Macro/Close-up of detail
        Frame 2: Dynamic Action shot
        Frame 3: Lifestyle/Atmospheric shot
        Frame 4: The Hero/Final shot
        
        Output ONLY the 4 prompts, separated by double newlines. No numbers, no labels."""
        tasks.append(o_async.chat(model='glm-5:cloud', messages=[{'role': 'user', 'content': storyboard_instruction}]))
    elif req.needs_image and req.template != "ad_copy":
        prompt_gen_instruction = f"""You are a professional creative director and visual prompt engineer.
        The user is creating a {req.template} about: "{req.topic}"
        Output ONLY a single, vivid 1-3 sentence image generation prompt. No explanations."""
        tasks.append(o_async.chat(model='glm-5:cloud', messages=[{'role': 'user', 'content': prompt_gen_instruction}]))

    try:
        results = await asyncio.gather(*tasks, return_exceptions=True)
    except Exception as e:
        print(f"Gather error: {e}")
        results = [Exception("Failed to start tasks")]

    def check_res(r):
        if isinstance(r, Exception):
            print(f"Task failed: {r}")
            return None
        return r

    content_text = extract_content(check_res(results[0]))
    if not content_text:
        content_text = "Failed to generate content. Please try again."

    diagram_code = ""
    image_prompt_info = ""

    idx = 1
    if req.needs_diagram and (req.template == "linkedin" or req.template == "email"):
        if len(results) > idx:
            diagram_code = check_res(results[idx]) or ""
            idx += 1
            
    if (req.template == "video" or (req.needs_image and req.template != "ad_copy")) and len(results) > idx:
        image_prompt_info = extract_content(check_res(results[idx])).strip()

    # ── 2. Image Generation ─────────────────────
    image_data_url = None
    generated_frames = []
    image_prompt_used = None

    infip_api_key = os.environ.get("INFIP_API_KEY")
    async with httpx.AsyncClient() as http_client:
        if req.template == "video":
            frame_prompts = [p.strip() for p in image_prompt_info.split("\n\n") if p.strip()][:4]
            if not frame_prompts:
                frame_prompts = [p.strip() for p in image_prompt_info.split("\n") if p.strip()][:4]
            if not frame_prompts:
                frame_prompts = [f"A cinematic frame showing {req.topic}", f"A lifestyle shot related to {req.topic}", f"A close up detail of {req.topic}", f"A final hero shot of {req.topic}"]


            print(f"Generating {len(frame_prompts)} frames in parallel via Infip...")

            async def fetch_frame(fp):
                if not infip_api_key:
                    return {"url": "https://images.unsplash.com/photo-1542291026-7eec264c27ff", "prompt": fp}
                try:
                    res = await http_client.post(
                        "https://api.infip.pro/v1/images/generations",
                        headers={"Authorization": f"Bearer {infip_api_key}", "Content-Type": "application/json"},
                        json={
                            "model": "img4",
                            "prompt": fp,
                            "n": 1,
                            "size": "1792x1024",
                            "response_format": "url"
                        },
                        timeout=60
                    )
                    if res.status_code == 200:
                        data = res.json()
                        img_url = data["data"][0]["url"]
                        # Fetch the actual image and return as base64 to avoid CORS in export
                        try:
                            img_res = await http_client.get(img_url, timeout=30)
                            if img_res.status_code == 200:
                                b64_img = base64.b64encode(img_res.content).decode("utf-8")
                                return {"url": f"data:image/jpeg;base64,{b64_img}", "prompt": fp}
                        except:
                            pass
                        return {"url": img_url, "prompt": fp}
                except Exception as e:
                    print(f"Infip Frame generation error: {e}")
                return {"url": "https://images.unsplash.com/photo-1542291026-7eec264c27ff", "prompt": fp}

            generated_frames = await asyncio.gather(*[fetch_frame(fp) for fp in frame_prompts])
            if generated_frames:
                image_data_url = generated_frames[0]["url"]
                image_prompt_used = generated_frames[0]["prompt"]
        elif req.needs_image and req.template != "ad_copy":
            image_prompt_used = image_prompt_info if image_prompt_info else req.topic
            print(f"Generating requested image via Infip for {image_prompt_used[:50]}...")
            if infip_api_key:
                try:
                    res = await http_client.post(
                        "https://api.infip.pro/v1/images/generations",
                        headers={"Authorization": f"Bearer {infip_api_key}", "Content-Type": "application/json"},
                        json={
                            "model": "img4",
                            "prompt": image_prompt_used,
                            "n": 1,
                            "size": "1792x1024",
                            "response_format": "url"
                        },
                        timeout=60
                    )
                    if res.status_code == 200:
                        data = res.json()
                        img_url = data["data"][0]["url"]
                        try:
                            img_res = await http_client.get(img_url, timeout=30)
                            if img_res.status_code == 200:
                                b64_img = base64.b64encode(img_res.content).decode("utf-8")
                                image_data_url = f"data:image/jpeg;base64,{b64_img}"
                            else:
                                image_data_url = img_url
                        except:
                            image_data_url = img_url
                except Exception as e:
                    print(f"Infip Image error: {e}")

    # ── 3. SEO Analysis ──────────────
    seo_data = {"score": 0, "tips": [], "keywords": []}
    try:
        seo_prompt = f"""
Analyze the following content for SEO and Output ONLY a raw JSON object with this exact structure:
{{
    "score": <integer from 0 to 100>,
    "tips": ["<improvement tip 1>", "<improvement tip 2>"],
    "keywords": ["<keyword 1>", "<keyword 2>"]
}}
Do NOT output markdown blocks. Just the raw JSON.

Content text: {content_text}
"""
        gemini_res = gemini_client.models.generate_content(
            model="gemini-3-flash-preview",
            contents=seo_prompt
        )
        res_text = gemini_res.text.strip()

        if res_text.startswith("```json"):
            res_text = res_text[7:]
        if res_text.endswith("```"):
            res_text = res_text[:-3]
        res_text = res_text.strip()

        seo_data = json.loads(res_text)
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"SEO Error: {e}")

    gen_id = save_generation(
        req.template, req.topic, req.tone, req.audience, req.identity, content_text,
        image_data_url, image_prompt_used, seo_data, user_id, diagram_code, batch_id, generated_frames
    )

    return {
        "id": gen_id, "content": content_text, "image_url": image_data_url,
        "image_prompt": image_prompt_used, "seo": seo_data, "frames": generated_frames,
        "diagram": diagram_code
    }

@app.post("/api/generate")
async def generate_content(req: GenerateRequest, request: Request):
    user = get_current_user(request)
    user_id = user["id"] if user else None
    try:
        return await run_generation(req, user_id)
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"Critical error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/generate_batch")
async def generate_batch(req: BatchGenerateRequest, request: Request):
    user = get_current_user(request)
    user_id = user["id"] if user else None

    topics = [t.strip() for t in req.topics if isinstance(t, str) and t.strip()]
    if not topics:
        raise HTTPException(status_code=400, detail="Provide at least one valid topic")
    if len(topics) > 8:
        raise HTTPException(status_code=400, detail="Batch limit exceeded (max 8 topics)")

    concurrency = max(1, min(req.max_concurrency, 3))
    semaphore = asyncio.Semaphore(concurrency)
    batch_id = secrets.token_hex(8)

    async def process_topic(idx, topic):
        item_req = GenerateRequest(
            template=req.template,
            topic=topic,
            tone=req.tone,
            audience=req.audience,
            identity=req.identity,
            needs_image=req.needs_image,
            needs_diagram=req.needs_diagram
        )
        async with semaphore:
            try:
                result = await run_generation(item_req, user_id, batch_id)
                return {"index": idx, "topic": topic, "success": True, "result": result}
            except Exception as e:
                print(f"Batch generation failed for topic '{topic}': {e}")
                return {"index": idx, "topic": topic, "success": False, "error": str(e)}

    results = await asyncio.gather(*[process_topic(i, topic) for i, topic in enumerate(topics)])
    ordered_results = sorted(results, key=lambda item: item["index"])
    success_count = len([r for r in ordered_results if r["success"]])
    failure_count = len(ordered_results) - success_count

    return {
        "total": len(ordered_results),
        "success_count": success_count,
        "failure_count": failure_count,
        "results": ordered_results
    }

@app.post("/api/generate_multi_templates")
async def generate_multi_templates(req: MultiTemplateGenerateRequest, request: Request):
    user = get_current_user(request)
    user_id = user["id"] if user else None

    allowed_templates = {"linkedin", "ad_copy", "email", "brand", "video"}
    templates = [t.strip() for t in req.templates if isinstance(t, str) and t.strip()]
    unique_templates = list(dict.fromkeys(templates))

    if not unique_templates:
        raise HTTPException(status_code=400, detail="Provide at least one template")
    if len(unique_templates) > 5:
        raise HTTPException(status_code=400, detail="Template limit exceeded (max 5)")
    invalid_templates = [t for t in unique_templates if t not in allowed_templates]
    if invalid_templates:
        raise HTTPException(status_code=400, detail=f"Invalid templates: {', '.join(invalid_templates)}")
    topic = req.topic.strip()
    if not topic:
        raise HTTPException(status_code=400, detail="Topic is required")

    concurrency = max(1, min(req.max_concurrency, 3))
    semaphore = asyncio.Semaphore(concurrency)
    batch_id = secrets.token_hex(8)

    async def process_template(idx, template):
        item_req = GenerateRequest(
            template=template,
            topic=topic,
            tone=req.tone,
            audience=req.audience,
            identity=req.identity,
            needs_image=req.needs_image,
            needs_diagram=req.needs_diagram
        )
        async with semaphore:
            try:
                result = await run_generation(item_req, user_id, batch_id)
                return {"index": idx, "template": template, "success": True, "result": result}
            except Exception as e:
                print(f"Template generation failed for template '{template}': {e}")
                return {"index": idx, "template": template, "success": False, "error": str(e)}

    results = await asyncio.gather(*[process_template(i, t) for i, t in enumerate(unique_templates)])
    ordered_results = sorted(results, key=lambda item: item["index"])
    success_count = len([r for r in ordered_results if r["success"]])
    failure_count = len(ordered_results) - success_count

    return {
        "topic": topic,
        "total": len(ordered_results),
        "success_count": success_count,
        "failure_count": failure_count,
        "results": ordered_results
    }

class ImageGenRequest(BaseModel):
    topic: str
    template: str = ""
    custom_prompt: str = ""

@app.post("/api/generate_image")
async def generate_image_endpoint(req: ImageGenRequest):
    """Generate a single image on demand for content."""
    clipdrop_api_key = os.environ.get("CLIPDROP_API_KEY")
    o_async = AsyncClient(
        host="https://ollama.com",
        headers={'Authorization': f"Bearer {os.environ.get('OLLAMA_API_KEY', '').strip()}"}
    )
    try:
        # If user provided a custom prompt, use it directly
        if req.custom_prompt and req.custom_prompt.strip():
            image_prompt = req.custom_prompt.strip()
        else:
            # Step 1: Generate an image prompt from the topic
            prompt_gen = f"""You are a professional creative director and visual prompt engineer.
        The user is creating a {req.template or 'content piece'} about: "{req.topic}"
        Output ONLY a single, vivid 1-3 sentence image generation prompt. No explanations."""
        
            res = await o_async.chat(model='glm-5:cloud', messages=[{'role': 'user', 'content': prompt_gen}])
            image_prompt = ""
            if isinstance(res, dict):
                image_prompt = res.get('message', {}).get('content', '')
            elif hasattr(res, 'message'):
                image_prompt = getattr(res.message, 'content', '')
            image_prompt = image_prompt.strip()
        
            if not image_prompt:
                image_prompt = req.topic

        # Step 2: Generate image via Infip
        image_url = None
        infip_api_key = os.environ.get("INFIP_API_KEY")
        if infip_api_key:
            async with httpx.AsyncClient() as http_client:
                try:
                    print(f"Generating on-demand image via Infip: {image_prompt[:60]}...")
                    res = await http_client.post(
                        "https://api.infip.pro/v1/images/generations",
                        headers={"Authorization": f"Bearer {infip_api_key}", "Content-Type": "application/json"},
                        json={
                            "model": "img4",
                            "prompt": image_prompt,
                            "n": 1,
                            "size": "1792x1024",
                            "response_format": "url"
                        },
                        timeout=60
                    )
                    if res.status_code == 200:
                        data = res.json()
                        if data.get("data") and len(data["data"]) > 0:
                            image_url = data["data"][0]["url"]
                except Exception as e:
                    print(f"Infip Image generation error: {e}")
        
        if not image_url:
            image_url = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=2564"
        
        # Consistent Base64 conversion for on-demand images
        if image_url and not image_url.startswith("data:"):
            async with httpx.AsyncClient() as http_client:
                try:
                    img_res = await http_client.get(image_url, timeout=30)
                    if img_res.status_code == 200:
                        content_type = img_res.headers.get("content-type", "image/jpeg")
                        b64 = base64.b64encode(img_res.content).decode("utf-8")
                        image_url = f"data:{content_type};base64,{b64}"
                except Exception as e:
                    print(f"Base64 conversion failed for on-demand image: {e}")

        return {"image_url": image_url, "image_prompt": image_prompt}
    except Exception as e:
        print(f"Image generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/analyze")
async def analyze_image(file: UploadFile = File(...)):
    o_client = Client(
        host="https://ollama.com",
        headers={'Authorization': 'Bearer ' + os.environ.get('OLLAMA_API_KEY', '').strip()}
    )
    try:
        # Read the uploaded image file
        image_content = await file.read()
        
        print("Analyzing image with gemma3:4b-cloud...")
        
        # Call Ollama vision model
        response = o_client.chat(
            model='gemma3:4b-cloud',
            messages=[{
                'role': 'user',
                'content': 'Analyze this image and provide a concise, vivid description of its content, mood, and visual elements. This description will be used to generate creative content. Output ONLY the description text.',
                'images': [image_content]
            }],
        )
        
        def extract_content(res):
            if isinstance(res, dict): return res.get('message', {}).get('content', '')
            if hasattr(res, 'message'): return getattr(res.message, 'content', '')
            return ""
            
        description = extract_content(response).strip()
        print(f"Image analysis complete: {description[:100]}...")
        
        return {"description": description}
    except Exception as e:
        print(f"Analysis error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/history")
def get_history(request: Request, limit: int = 20):
    """Get recent generation history."""
    try:
        user = get_current_user(request)
        user_id = user["id"] if user else None
        rows = get_generations(user_id, limit)
        return {"generations": rows}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/history/{gen_id}")
def delete_history_item(gen_id: int, request: Request):
    """Delete a generation from history."""
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not logged in")
    user_id = user["id"]
    
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("DELETE FROM generations WHERE id = ? AND (user_id = ? OR user_id IS NULL)", (gen_id, user_id))
    rows_affected = c.rowcount
    conn.commit()
    conn.close()
    
    if rows_affected == 0:
        raise HTTPException(status_code=404, detail="Generation not found or unauthorized")
    
    return {"status": "success"}

@app.delete("/api/history")
def delete_all_history(request: Request):
    """Delete all history for the current user."""
    user = get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not logged in")
    user_id = user["id"]

    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("DELETE FROM generations WHERE user_id = ?", (user_id,))
    deleted_count = c.rowcount if c.rowcount is not None else 0
    conn.commit()
    conn.close()

    return {"status": "success", "deleted": deleted_count}


class VideoRequest(BaseModel):
    topic: str

@app.post("/api/generate_hunyuan")
def generate_hunyuan_video(req: VideoRequest):
    raise HTTPException(
        status_code=501,
        detail="Hunyuan Video generation is currently disabled. Please provide a FAL_KEY in the .env file to enable this feature."
    )


@app.post("/api/edit")
def edit_content(req: EditRequest):
    # Enhanced prompt for better AI editing
    prompt = f"""You are an expert content editor. Your task is to revise the given text according to the specific instruction and tone.

Instruction: {req.instruction}
Target Tone: {req.tone}
Original Text: "{req.text}"

Please provide ONLY the revised text that fulfills the instruction and maintains the specified tone. Do not include explanations, quotes, or additional commentary."""

    try:
        response = gemini_client.models.generate_content(
            model="gemini-2.0-flash",
            contents=prompt
        )
        revised_text = response.text.strip()
        return {"revised_text": revised_text}

    except Exception as e:
        error_msg = f"AI editing failed: {str(e)}"
        raise HTTPException(status_code=500, detail=error_msg)


@app.get("/api/ollama/models")
def get_ollama_models():
    """Get available Ollama models and current configuration"""
    ollama_mode = os.environ.get('OLLAMA_MODE', 'local').lower()
    ollama_host = os.environ.get('OLLAMA_HOST', 'http://localhost:11434')
    ollama_model = os.environ.get('OLLAMA_MODEL', 'llama3.1:8b')
    
    if ollama_mode == 'local':
        try:
            o_client = Client(host=ollama_host)
            models_response = o_client.list()
            
            # Extract model names from the response
            available_models = []
            if hasattr(models_response, 'models'):
                available_models = [model.model for model in models_response.models]
            elif isinstance(models_response, dict) and 'models' in models_response:
                available_models = [model.get('name', model.get('model', '')) for model in models_response['models']]
            
            return {
                "mode": ollama_mode,
                "host": ollama_host,
                "current_model": ollama_model,
                "available_models": available_models,
                "status": "connected"
            }
        except Exception as e:
            return {
                "mode": ollama_mode,
                "host": ollama_host,
                "current_model": ollama_model,
                "available_models": [],
                "status": "error",
                "error": f"Cannot connect to local Ollama: {str(e)}"
            }
    else:
        # Cloud mode
        ollama_model = os.environ.get('OLLAMA_MODEL', 'gemma3:4b-cloud')
        return {
            "mode": ollama_mode,
            "host": "cloud",
            "current_model": ollama_model,
            "available_models": [ollama_model],
            "status": "cloud"
        }


@app.get("/api/image-proxy")
async def image_proxy(url: str):
    if not url:
        raise HTTPException(status_code=400, detail="URL is required")
    if url.startswith("data:"):
        return {"data_url": url}
    async with httpx.AsyncClient(follow_redirects=True) as client:
        try:
            resp = await client.get(url, timeout=30)
            if resp.status_code == 200:
                content_type = resp.headers.get("content-type", "image/jpeg")
                b64 = base64.b64encode(resp.content).decode("utf-8")
                return {"data_url": f"data:{content_type};base64,{b64}"}
            else:
                print(f"Proxy failed with status {resp.status_code} for {url}")
        except Exception as e:
            print(f"Proxy error for {url}: {e}")
    raise HTTPException(status_code=400, detail="Failed to proxy image")

@app.get("/api/download_video")
async def download_video():
    video_url = "https://www.w3schools.com/html/mov_bbb.mp4"
    async def stream_video():
        async with httpx.AsyncClient() as client:
            async with client.stream("GET", video_url) as response:
                async for chunk in response.aiter_bytes():
                    yield chunk
    
    return StreamingResponse(
        stream_video(), 
        media_type="video/mp4",
        headers={"Content-Disposition": "attachment; filename=cinematic_ad.mp4"}
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
