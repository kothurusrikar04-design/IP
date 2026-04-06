# AI Creative Studio

AI Creative Studio is a powerful, full-stack content generation platform that leverages state-of-the-art AI models to create multi-format marketing assets. From high-engagement LinkedIn posts to cinematic video storyboards, the platform automates the creative workflow with integrated text, image, and diagram generation.

## 🚀 Key Features

-   **Multi-Template Generation**: Create LinkedIn posts, Ad Copy, Blog Intros, and Marketing Emails in one go.
-   **Cinematic Storyboarding**: Generate 4-scene video ad scripts with AI-generated visual frames.
-   **AI Visuals**: Integrated image generation (via Infip) and diagram mapping (via Napkin AI).
-   **SEO Insights**: Automatic SEO analysis for every piece of content created (powered by Google Gemini).
-   **Manuscript Editor**: Professional document-style editor for refining AI-generated content.
-   **User Authentication**: Secure login system with encrypted sessions and generation history tracking.

## 🛠 Tech Stack

### Frontend
-   **Framework**: React 18, Vite
-   **Interactions**: Framer Motion (animations), Lucide React (icons)
-   **Exports**: `docx` (Word), `jspdf` (PDF)
-   **Visuals**: Mermaid.js (diagram renderings)

### Backend
-   **Server**: FastAPI (Python 3.10+)
-   **Database**: SQLite (SQLAlchemy/AIO-compatible logic)
-   **Communication**: HTTPX Async client
-   **Security**: Bcrypt password hashing, Token-based sessions

### AI Services
-   **Text**: Ollama Cloud (`gemma3:4b-cloud`, `glm-5:cloud`)
-   **SEO & Analysis**: Google Gemini
-   **Images**: Infip API (`img4` model)
-   **Diagrams**: Napkin AI (SVG visual graphs)

## 📁 Project Structure

```text
AI Creative Studio/
├── src/                # React Frontend
│   ├── App.jsx         # Main application logic & routing
│   ├── index.css       # Global design system & animations
│   └── config.js       # Centralized API configuration
├── server/             # FastAPI Backend
│   ├── main.py         # Entry point, API endpoints & AI logic
│   ├── .env.example    # Template for required API keys
│   └── studio.db       # Primary SQLite database
├── package.json        # Frontend dependencies & scripts
└── requirements.txt    # Backend Python dependencies
```

## ⚙️ Setup & Installation

### 1. Prerequisites
-   **Node.js** (v18 or higher)
-   **Python** (v3.10 or higher)
-   **API Keys** (See `.env.example` in the server folder)

### 2. Backend Setup
```bash
cd server
python -m venv .venv
# Windows:
.venv\Scripts\activate
# install dependencies:
pip install -r requirements.txt
# Run the server:
python main.py
```
*The backend server runs on `http://localhost:8001`.*

### 3. Frontend Setup
```bash
# From the root directory:
npm install
npm run dev
```
*The frontend runs on `http://localhost:5173`.*

## 🔑 Environment Variables
Create a `.env` file in the `server/` directory. Refer to `.env.example` for the required structure:
-   `GEMINI_API_KEY`: Core analysis & SEO metadata.
-   `OLLAMA_API_KEY`: Content generation.
-   `INFIP_API_KEY`: High-quality image generation.
-   `NAPKIN_API_KEY`: Visual graph/diagram generation.

## 📜 API Overview
-   `POST /api/register` / `login`: User auth management.
-   `POST /api/generate`: Single template generation.
-   `POST /api/generate_multi_templates`: Batch processing for multiple formats.
-   `POST /api/generate_image`: On-demand AI visual creation.
-   `POST /api/edit`: AI-powered text refinement & polishing.
-   `GET /api/history`: Retrieval of user-specific generation logs.

---
*Built for modern creative teams who prioritize speed and quality.*
