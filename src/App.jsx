import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import {
    Bell, Sparkles, ArrowRight, FileText, Rocket, Mail, PenTool, Plus,
    Send, Bold, Italic, List, History, Grid, Settings, Wand2, SlidersHorizontal,
    ArrowLeft, Search, Maximize, CheckCircle2, Users, Lightbulb, ChevronDown,
    PencilLine, Zap, HelpCircle, Megaphone, X, Linkedin, AtSign, Activity, TrendingUp,
    Copy, Check, RefreshCw, Download, Loader2, Trash2, User, Calendar, BarChart3, LogOut, BookOpen, Target
} from 'lucide-react';
import API_BASE from './config.js';
import { Document, Packer, Paragraph, TextRun, ImageRun, AlignmentType } from 'docx';
import jsPDF from 'jspdf';
import { saveAs } from 'file-saver';

console.log("jsPDF Loaded:", jsPDF);

// Utility component for portal-based dropdown
function PortalDropdown({ isOpen, onClose, children, triggerRef }) {
    const [position, setPosition] = useState({ top: 0, left: 0 });

    useEffect(() => {
        if (isOpen && triggerRef.current) {
            const rect = triggerRef.current.getBoundingClientRect();
            const dropdownWidth = 200;
            const viewportWidth = window.innerWidth;
            
            let left = rect.right - dropdownWidth;
            let top = rect.bottom + 8;
            
            // Keep within viewport horizontally
            if (left < 8) {
                left = 8;
            }
            if (left + dropdownWidth > viewportWidth - 8) {
                left = viewportWidth - dropdownWidth - 8;
            }
            
            // Keep within viewport vertically
            const dropdownHeight = 160;
            if (top + dropdownHeight > window.innerHeight - 20) {
                top = rect.top - dropdownHeight - 8;
            }
            
            setPosition({ top, left });
        }
    }, [isOpen, triggerRef]);

    if (!isOpen) return null;

    return createPortal(
        <div 
            className="portal-dropdown-overlay" 
            onClick={onClose}
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 9999,
                pointerEvents: 'auto'
            }}
        >
            <div 
                className="export-dropdown-menu" 
                onClick={(e) => e.stopPropagation()}
                style={{ 
                    position: 'fixed', 
                    top: `${position.top}px`, 
                    left: `${position.left}px`,
                    transform: 'none',
                    right: 'auto'
                }}
            >
                {children}
            </div>
        </div>,
        document.body
    );
}
console.log("API_BASE:", API_BASE);

export default function App() {
    const [currentPage, setCurrentPage] = useState('home');
    const [selectedTemplate, setSelectedTemplate] = useState(null);
    const [selectedTemplates, setSelectedTemplates] = useState([]);
    const [generatedContent, setGeneratedContent] = useState('');
    const [generatedTopic, setGeneratedTopic] = useState('');
    const [generatedImage, setGeneratedImage] = useState(null);
    const [generatedImagePrompt, setGeneratedImagePrompt] = useState('');
    const [generatedSEO, setGeneratedSEO] = useState(null);
    const [generatedFrames, setGeneratedFrames] = useState([]); // For video ads
    const [generatedDiagram, setGeneratedDiagram] = useState('');
    const [customBatchTasks, setCustomBatchTasks] = useState(null);
    const [isAIEditing, setIsAIEditing] = useState(false); // AI edit loading state
    const [brandTone, setBrandTone] = useState('Professional');
    const [audience, setAudience] = useState('');
    const [brandIdentity, setBrandIdentity] = useState('');
    const [batchResults, setBatchResults] = useState([]);
    const [batchSummary, setBatchSummary] = useState(null);
    const [chatStep, setChatStep] = useState(0);
    const [chatMessages, setChatMessages] = useState([]);

    const [user, setUser] = useState(null);
    const [showLoginModal, setShowLoginModal] = useState(false);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [historyData, setHistoryData] = useState([]);
    const [showUserDetails, setShowUserDetails] = useState(false);

    const handleUniversalBack = () => {
        if (currentPage === 'generation_chat' || currentPage === 'home') {
            setCurrentPage('home');
        } else if (batchResults && batchResults.length > 0 && chatStep === 3) {
            setCurrentPage('generation_chat');
        } else {
            setCurrentPage('home');
        }
    };


    React.useEffect(() => {
        const fetchUser = async () => {
            const token = localStorage.getItem('token');
            if (!token) return;
            try {
                const res = await fetch(`${API_BASE}/api/me`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    setUser(data);
                } else {
                    localStorage.removeItem('token');
                }
            } catch (e) { console.error(e) }
        };
        fetchUser();
    }, []);

    const loadHistory = async () => {
        const token = localStorage.getItem('token');
        if (!token) {
            setShowLoginModal(true);
            return;
        }
        try {
            const res = await fetch(`${API_BASE}/api/history?limit=50`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setHistoryData(data.generations);
                setShowHistoryModal(true);
            }
        } catch (e) { console.error(e); }
    };

    const toggleTemplateSelection = (templateId) => {
        setSelectedTemplates((prev) => {
            if (prev.includes(templateId)) {
                const next = prev.filter((id) => id !== templateId);
                setSelectedTemplate(next[0] || null);
                return next;
            }
            const next = [...prev, templateId];
            setSelectedTemplate(templateId);
            return next;
        });
    };

    const handleExport = async (format) => {
        console.log(`Starting export for format: ${format}`);
        if (!generatedContent && format !== 'mp4') {
            console.warn("No content found for export");
            alert("No content available to export!");
            return;
        }

        const fileName = `AI_Creative_Studio_${selectedTemplate || 'export'}`;
        
        const convertSvgDataUrlToPng = async (svgDataUrl) => {
            try {
                return await new Promise((resolve) => {
                    const img = new Image();
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        canvas.width = img.width || 800;
                        canvas.height = img.height || 600;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        resolve(canvas.toDataURL('image/png'));
                    };
                    img.onerror = () => resolve(svgDataUrl); // Fallback to raw if conversion fails
                    img.src = svgDataUrl;
                });
            } catch (e) { return svgDataUrl; }
        };

        const fetchImageAsBase64 = async (url) => {
            if (!url) return null;
            
            // If it's already a data URL, handle it
            if (url.startsWith('data:')) {
                if (url.includes('image/svg+xml')) {
                    return await convertSvgDataUrlToPng(url);
                }
                return url;
            }

            try {
                // Use backend proxy to avoid CORS issues if it's not a data URL
                const response = await fetch(`${API_BASE}/api/image-proxy?url=${encodeURIComponent(url)}`);
                if (response.ok) {
                    const data = await response.json();
                    let resUrl = data.data_url;
                    // If proxy returns SVG, convert to PNG
                    if (resUrl && resUrl.includes('image/svg+xml')) {
                        resUrl = await convertSvgDataUrlToPng(resUrl);
                    }
                    return resUrl;
                }
                
                // Fallback to direct fetch if proxy fails (might work for same-origin)
                const directResponse = await fetch(url);
                const blob = await directResponse.blob();
                return new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(blob);
                });
            } catch (e) {
                console.error("Image retrieval failed", e);
                return null;
            }
        };

        try {
            if (format === 'txt') {
                const blob = new Blob([generatedContent], { type: 'text/plain;charset=utf-8' });
                saveAs(blob, `${fileName}.txt`);
                console.log("TXT Export complete");
            } else if (format === 'pdf') {
                console.log("Generating PDF...");
                const doc = new jsPDF();
                const pageHeight = doc.internal.pageSize.getHeight();
                let y = 20;

                if (generatedImage) {
                    const imgData = await fetchImageAsBase64(generatedImage);
                    if (imgData) {
                        try {
                            const format = imgData.split(';')[0].split('/')[1].toUpperCase();
                            const jspdfFormat = ['JPEG', 'PNG', 'WEBP'].includes(format) ? format : 'JPEG';
                            
                            const imgProps = doc.getImageProperties(imgData);
                            const maxWidth = 180;
                            const imgWidth = maxWidth;
                            const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
                            doc.addImage(imgData, jspdfFormat, 15, y, imgWidth, imgHeight);
                            y += imgHeight + 10;
                        } catch (imgErr) {
                            console.warn("Failed to add image to PDF", imgErr);
                        }
                    }
                } else if (generatedFrames && generatedFrames.length > 0) {
                    for (const frame of generatedFrames) {
                        const imgData = await fetchImageAsBase64(frame.url);
                        if (imgData) {
                            try {
                                const format = imgData.split(';')[0].split('/')[1].toUpperCase();
                                const jspdfFormat = ['JPEG', 'PNG', 'WEBP'].includes(format) ? format : 'JPEG';

                                const imgProps = doc.getImageProperties(imgData);
                                const maxWidth = 180;
                                const imgWidth = maxWidth;
                                const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
                                
                                if (y + imgHeight > pageHeight - 20) {
                                    doc.addPage();
                                    y = 20;
                                }
                                
                                doc.addImage(imgData, jspdfFormat, 15, y, imgWidth, imgHeight);
                                y += imgHeight + 5;
                                doc.setFontSize(10);
                                doc.setTextColor(150);
                                doc.text(frame.prompt || "Storyboard Frame", 15, y);
                                y += 10;
                            } catch (imgErr) {
                                console.warn("Failed to add frame to PDF", imgErr);
                            }
                        }
                    }
                }
                
                doc.setFontSize(12);
                doc.setTextColor(0);
                const textToExport = typeof generatedContent === 'string' 
                    ? generatedContent 
                    : JSON.stringify(generatedContent, null, 2);

                const lines = doc.splitTextToSize(textToExport, 180);
                for (let i = 0; i < lines.length; i++) {
                    if (y > pageHeight - 20) {
                        doc.addPage();
                        y = 20;
                    }
                    doc.text(lines[i], 15, y);
                    y += 7;
                }
                doc.save(`${fileName}.pdf`);
                console.log("PDF Export complete");
                alert("PDF Download Started!");
            } else if (format === 'docx') {
                console.log("Generating DOCX...");
                
                let docChildren = [];
                
                if (generatedImage) {
                    try {
                        const imgData = await fetchImageAsBase64(generatedImage);
                        if (imgData && imgData.startsWith('data:')) {
                            const b64Data = imgData.split(',')[1];
                            const imgArrayBuffer = Uint8Array.from(atob(b64Data), c => c.charCodeAt(0)).buffer;
                            
                            docChildren.push(new Paragraph({
                                alignment: AlignmentType.CENTER,
                                children: [
                                    new ImageRun({
                                        data: imgArrayBuffer,
                                        transformation: {
                                            width: 500,
                                            height: 300,
                                        },
                                    }),
                                ],
                            }));
                            docChildren.push(new Paragraph({ children: [new TextRun("")] })); // Spacer
                        }
                    } catch (imgErr) {
                        console.warn("Failed to add image to DOCX", imgErr);
                    }
                } else if (generatedFrames && generatedFrames.length > 0) {
                    for (const frame of generatedFrames) {
                        try {
                            const imgData = await fetchImageAsBase64(frame.url);
                            if (imgData) {
                                const b64Data = imgData.split(',')[1];
                                const imgArrayBuffer = Uint8Array.from(atob(b64Data), c => c.charCodeAt(0)).buffer;
                                
                                docChildren.push(new Paragraph({
                                    alignment: AlignmentType.CENTER,
                                    children: [
                                        new ImageRun({
                                            data: imgArrayBuffer,
                                            transformation: {
                                                width: 400,
                                                height: 240,
                                            },
                                        }),
                                    ],
                                }));
                                docChildren.push(new Paragraph({ 
                                    alignment: AlignmentType.CENTER,
                                    children: [new TextRun({ text: frame.prompt || "Storyboard Frame", size: 18, color: "666666", italic: true })] 
                                }));
                                docChildren.push(new Paragraph({ children: [new TextRun("")] })); // Spacer
                            }
                        } catch (imgErr) {
                            console.warn("Failed to add frame to DOCX", imgErr);
                        }
                    }
                }

                const contentLines = (generatedContent || '').split('\n');
                contentLines.forEach(line => {
                    docChildren.push(new Paragraph({
                        children: [new TextRun(line)]
                    }));
                });

                const doc = new Document({
                    sections: [{
                        properties: {},
                        children: docChildren
                    }]
                });
                const blob = await Packer.toBlob(doc);
                saveAs(blob, `${fileName}.docx`);
                console.log("DOCX Export complete");
            } else if (format === 'mp4') {
                console.log("Navigating to MP4 proxy...");
                // Force a direct download link creation to be safer
                const downloadUrl = `${API_BASE}/api/download_video`;
                const a = document.createElement('a');
                a.href = downloadUrl;
                a.download = 'cinematic_ad.mp4';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                alert("MP4 Download Started! Please check your browser's download bar.");
            }
        } catch (err) {
            console.error("Export failure:", err);
            alert("Export failed: " + err.message);
        }
    };

    return (
        <div className="container">
            <Navbar
                currentPage={currentPage}
                onNavigate={setCurrentPage}
                selectedTemplate={selectedTemplate}
                user={user}
                setShowLoginModal={setShowLoginModal}
                loadHistory={loadHistory}
                setUser={setUser}
                showUserDetails={showUserDetails}
                setShowUserDetails={setShowUserDetails}
                batchResults={batchResults}
                chatStep={chatStep}
                handleBack={handleUniversalBack}
                handleExport={handleExport}
            />

            <AuthModal isOpen={showLoginModal} onClose={() => setShowLoginModal(false)} setUser={setUser} />
            <HistoryModal isOpen={showHistoryModal} onClose={() => setShowHistoryModal(false)} historyData={historyData} setHistoryData={setHistoryData} onNavigate={setCurrentPage} setSelectedTemplate={setSelectedTemplate} setSelectedTemplates={setSelectedTemplates} setGeneratedContent={setGeneratedContent} setGeneratedTopic={setGeneratedTopic} setGeneratedImage={setGeneratedImage} setGeneratedDiagram={setGeneratedDiagram} setGeneratedSEO={setGeneratedSEO} setGeneratedFrames={setGeneratedFrames} />
            <UserDetailsPanel isOpen={showUserDetails} onClose={() => setShowUserDetails(false)} user={user} setUser={setUser} />


            <AnimatePresence mode="wait">
                {currentPage === 'home' ? (
                    <motion.div
                        key="home"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.4 }}
                    >
                        <HomeHub
                            onNavigate={setCurrentPage}
                            selectedTemplate={selectedTemplate}
                            selectedTemplates={selectedTemplates}
                            setSelectedTemplate={setSelectedTemplate}
                            setSelectedTemplates={setSelectedTemplates}
                            toggleTemplateSelection={toggleTemplateSelection}
                            setGeneratedContent={setGeneratedContent}
                            setGeneratedTopic={setGeneratedTopic}
                            setGeneratedImage={setGeneratedImage}
                            setGeneratedImagePrompt={setGeneratedImagePrompt}
                            setGeneratedSEO={setGeneratedSEO}
                            setGeneratedFrames={setGeneratedFrames}
                            setGeneratedDiagram={setGeneratedDiagram}
                            brandTone={brandTone}
                            setBrandTone={setBrandTone}
                            audience={audience}
                            setAudience={setAudience}
                            brandIdentity={brandIdentity}
                            setBrandIdentity={setBrandIdentity}
                            setCustomBatchTasks={setCustomBatchTasks}
                            setBatchResults={setBatchResults}
                            setBatchSummary={setBatchSummary}
                            setChatStep={setChatStep}
                            setChatMessages={setChatMessages}
                        />
                    </motion.div>
                ) : currentPage === 'template_config' ? (
                    <motion.div
                        key="template_config"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ duration: 0.4 }}
                    >
                        <TemplateConfigPage selectedTemplate={selectedTemplate} onNavigate={setCurrentPage} onBack={handleUniversalBack} generatedContent={generatedContent} generatedImage={generatedImage} imagePrompt={generatedImagePrompt} seo={generatedSEO} brandTone={brandTone} generatedDiagram={generatedDiagram} topic={generatedTopic} isAIEditing={isAIEditing} setIsAIEditing={setIsAIEditing} />
                    </motion.div>
                ) : currentPage === 'generation_chat' ? (
                    <motion.div
                        key="generation_chat"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.05 }}
                        transition={{ duration: 0.4 }}
                    >
                        <GenerationChatPage
                            selectedTemplate={selectedTemplate}
                            selectedTemplates={selectedTemplates}
                            topic={generatedTopic}
                            customBatchTasks={customBatchTasks}
                            batchResults={batchResults}
                            setBatchResults={setBatchResults}
                            batchSummary={batchSummary}
                            setBatchSummary={setBatchSummary}
                            chatStep={chatStep}
                            setChatStep={setChatStep}
                            chatMessages={chatMessages}
                            setChatMessages={setChatMessages}
                            brandTone={brandTone}
                            audience={audience}
                            brandIdentity={brandIdentity}
                            onNavigate={setCurrentPage}
                            setGeneratedContent={setGeneratedContent}
                            setGeneratedTopic={setGeneratedTopic}
                            setGeneratedImage={setGeneratedImage}
                            setGeneratedImagePrompt={setGeneratedImagePrompt}
                            setGeneratedSEO={setGeneratedSEO}
                            setGeneratedFrames={setGeneratedFrames}
                            setGeneratedDiagram={setGeneratedDiagram}
                            setSelectedTemplate={setSelectedTemplate}
                        />
                    </motion.div>
                ) : currentPage === 'video_preview' ? (
                    <motion.div
                        key="video_preview"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ duration: 0.4 }}
                    >
                        <VideoPreviewPage
                            onNavigate={setCurrentPage}
                            onBack={handleUniversalBack}
                            frames={generatedFrames}
                            topic={generatedTopic}
                            content={generatedContent}
                            brandTone={brandTone}
                        />
                    </motion.div>
                ) : currentPage === 'email_preview' ? (
                    <motion.div
                        key="email_preview"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ duration: 0.4 }}
                    >
                        <EmailPreviewPage
                            onNavigate={setCurrentPage}
                            onBack={handleUniversalBack}
                            generatedContent={generatedContent}
                            topic={generatedTopic}
                            generatedImage={generatedImage}
                            imagePrompt={generatedImagePrompt}
                            seo={generatedSEO}
                            brandTone={brandTone}
                            generatedDiagram={generatedDiagram}
                            isAIEditing={isAIEditing}
                            setIsAIEditing={setIsAIEditing}
                            user={user}
                        />
                    </motion.div>

                ) : currentPage === 'email_page' ? (
                    <motion.div
                        key="email_page"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ duration: 0.4 }}
                    >
                        <CustomEmailPage onNavigate={setCurrentPage} onBack={handleUniversalBack} generatedContent={generatedContent} topic={generatedTopic} generatedImage={generatedImage} imagePrompt={generatedImagePrompt} seo={generatedSEO} brandTone={brandTone} isAIEditing={isAIEditing} setIsAIEditing={setIsAIEditing} />
                    </motion.div>
                ) : (
                    <motion.div
                        key="editor"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ duration: 0.4 }}
                    >
                        <EditorPage 
                            selectedTemplate={selectedTemplate} 
                            generatedContent={generatedContent} 
                            setGeneratedContent={setGeneratedContent}
                            seo={generatedSEO} 
                            brandTone={brandTone} 
                            topic={generatedTopic} 
                            generatedImage={generatedImage}
                            setGeneratedImage={setGeneratedImage}
                            imagePrompt={generatedImagePrompt}
                            setGeneratedImagePrompt={setGeneratedImagePrompt}
                            isAIEditing={isAIEditing}
                            setIsAIEditing={setIsAIEditing}
                        />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// ----------------------------------------------------------------------
// Generation Chat Page
// ----------------------------------------------------------------------
function GenerationChatPage({
    selectedTemplate,
    selectedTemplates,
    topic,
    customBatchTasks,
    batchResults,
    setBatchResults,
    batchSummary,
    setBatchSummary,
    chatStep: step,
    setChatStep: setStep,
    chatMessages: messages,
    setChatMessages: setMessages,
    brandTone,
    audience,
    brandIdentity,
    onNavigate,
    setGeneratedContent,
    setGeneratedTopic,
    setGeneratedImage,
    setGeneratedImagePrompt,
    setGeneratedSEO,
    setGeneratedFrames,
    setGeneratedDiagram,
    setSelectedTemplate
}) {
    const [wantsImage, setWantsImage] = useState(false);
    const generationStarted = React.useRef(false);
    const [isGenerating, setIsGenerating] = useState(false);


    const multiTemplateEndpointMissingRef = React.useRef(false);
    const selectedTemplateList = selectedTemplates?.length ? selectedTemplates : (selectedTemplate ? [selectedTemplate] : []);
    const selectedTemplateLabel = selectedTemplateList
        .map((id) => TEMPLATE_CATEGORIES.find((t) => t.id === id)?.label || id)
        .join(', ');
    const [loadingStep, setLoadingStep] = useState('');

    const hasImageTemplate = selectedTemplateList.includes('linkedin') || selectedTemplateList.includes('email') || (customBatchTasks && customBatchTasks.some(t => ['linkedin', 'email'].includes(t.template)));
    const hasDiagramTemplate = selectedTemplateList.includes('linkedin') || selectedTemplateList.includes('email') || (customBatchTasks && customBatchTasks.some(t => ['linkedin', 'email'].includes(t.template)));

    React.useEffect(() => {
        if (messages.length === 0 && !generationStarted.current) {
            const multiLabel = selectedTemplateList.length > 1 ? `multiple templates (${selectedTemplateLabel})` : `a ${selectedTemplateLabel || 'content draft'}`;
            
            if (hasImageTemplate) {
                setMessages([
                    { role: 'assistant', text: `You're creating ${multiLabel}. Do you want AI generated images for the templates that support it?` }
                ]);
                setStep(0);
            } else if (hasDiagramTemplate) {
                setMessages([
                    { role: 'assistant', text: `You're creating ${multiLabel}. Do you need a Napkin AI visual graph mapping for the supported templates?` }
                ]);
                setStep(1);
            } else {
                setMessages([
                    { role: 'assistant', text: `You're creating ${multiLabel}. Preparing to generate content...` }
                ]);
                setStep(2);
                generationStarted.current = true;
                setTimeout(() => startGeneration(false, false), 600);
            }
        }
    }, [messages.length, hasImageTemplate, hasDiagramTemplate, selectedTemplateList.length, selectedTemplateLabel, setMessages, setStep]);


    // useEffect removed so it falls back to the default message states and options

    const getTopicList = () =>
        topic
            .split(/\r?\n|;/g)
            .map((t) => t.trim())
            .filter(Boolean);

    const openGeneratedResult = (resultData, resultTopic, resultTemplate = selectedTemplate) => {
        if (resultTemplate) setSelectedTemplate(resultTemplate);
        setGeneratedTopic(resultTopic || topic);
        setGeneratedContent(resultData.content || '');
        setGeneratedImage(resultData.image_url || null);
        setGeneratedImagePrompt(resultData.image_prompt || '');
        setGeneratedSEO(resultData.seo || null);
        setGeneratedFrames(resultData.frames || []);
        setGeneratedDiagram(resultData.diagram || '');

        if (resultTemplate === 'linkedin') onNavigate('template_config');
        else if (resultTemplate === 'email') onNavigate('email_preview');
        else if (resultTemplate === 'brand') onNavigate('email_page');
        else if (resultTemplate === 'video') onNavigate('video_preview');
        else onNavigate('editor');
    };

    const startGeneration = async (needsImage, needsDiagram) => {
        if (isGenerating) return;
        setIsGenerating(true);
        if (window.activeLoadInterval) clearInterval(window.activeLoadInterval);
        setStep(2);
        setMessages(prev => [...prev, { role: 'assistant', text: 'Engaging AI Engine...' }]);
        setBatchResults([]);
        setBatchSummary(null);

        if (selectedTemplateList.length === 1 && selectedTemplateList[0] === 'video') {
            setLoadingStep("Brainstorming Cinematic Scenes...");
            const steps = [
                "Writing AI Production Script...",
                "Generating 4K Storyboard Frames...",
                "Capturing Product Silhouettes...",
                "Finalizing Cinematic Export..."
            ];
            let stepIdx = 0;
            const stepInterval = setInterval(() => {
                if (stepIdx < steps.length) {
                    setLoadingStep(steps[stepIdx]);
                    stepIdx++;
                }
            }, 6000);
            window.activeLoadInterval = stepInterval;
        }

        try {
            const token = localStorage.getItem('token') || '';
            const topicList = getTopicList();
            const isTopicBatch = topicList.length > 1;
            const isTemplateBatch = selectedTemplateList.length > 1;

            if (customBatchTasks && customBatchTasks.length > 0) {
                const finalResults = [];
                let successCount = 0;
                for (let i = 0; i < customBatchTasks.length; i++) {
                    const task = customBatchTasks[i];
                    try {
                        const res = await fetch(`${API_BASE}/api/generate`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                            body: JSON.stringify({
                                template: task.template,
                                topic: task.topic,
                                tone: brandTone,
                                audience: audience,
                                identity: brandIdentity,
                                needs_image: needsImage,
                                needs_diagram: needsDiagram
                            })
                        });
                        if (!res.ok) throw new Error(`HTTP ${res.status}`);
                        const result = await res.json();
                        finalResults.push({ index: i, template: task.template, topic: task.topic, success: true, result });
                        successCount++;
                    } catch (err) {
                        finalResults.push({ index: i, template: task.template, topic: task.topic, success: false, error: err.message });
                    }
                }

                setBatchResults(finalResults.map((item) => ({
                    ...item,
                    label: TEMPLATE_CATEGORIES.find((t) => t.id === item.template)?.label || item.template
                })));
                setBatchSummary({
                    total: customBatchTasks.length,
                    success_count: successCount,
                    failure_count: customBatchTasks.length - successCount
                });
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    text: `Batch generation complete: ${successCount}/${customBatchTasks.length} successful. Select a result below to open it.`
                }]);
                setStep(3);
                return;
            }

            if (isTemplateBatch) {
                const buildTemplateFallback = async () => {
                    const settled = await Promise.all(
                        selectedTemplateList.map(async (template, index) => {
                            try {
                                const singleRes = await fetch(`${API_BASE}/api/generate`, {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                                    body: JSON.stringify({
                                        template,
                                        topic: topicList[0] || topic,
                                        tone: brandTone,
                                        audience: audience,
                                        identity: brandIdentity,
                                        needs_image: needsImage,
                                        needs_diagram: needsDiagram
                                    })
                                });
                                if (!singleRes.ok) {
                                    return { index, template, success: false, error: `HTTP ${singleRes.status}` };
                                }
                                const result = await singleRes.json();
                                return { index, template, success: true, result };
                            } catch (fallbackErr) {
                                return { index, template, success: false, error: fallbackErr.message || 'Request failed' };
                            }
                        })
                    );
                    const successCount = settled.filter(item => item.success).length;
                    return {
                        total: settled.length,
                        success_count: successCount,
                        failure_count: settled.length - successCount,
                        results: settled
                    };
                };

                let data = null;
                if (multiTemplateEndpointMissingRef.current) {
                    data = await buildTemplateFallback();
                } else {
                    const res = await fetch(`${API_BASE}/api/generate_multi_templates`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                        body: JSON.stringify({
                            templates: selectedTemplateList,
                            topic: topicList[0] || topic,
                            tone: brandTone,
                            audience: audience,
                            identity: brandIdentity,
                            needs_image: needsImage,
                            needs_diagram: needsDiagram
                        })
                    });

                    if (res.status === 404) {
                        multiTemplateEndpointMissingRef.current = true;
                        data = await buildTemplateFallback();
                    } else {
                        if (!res.ok) throw new Error("Failed to generate templates");
                        data = await res.json();
                    }
                }
                const successful = data.results.filter(item => item.success);
                if (!successful.length) throw new Error("All template generations failed");

                setBatchResults(data.results.map((item) => ({
                    ...item,
                    label: TEMPLATE_CATEGORIES.find((t) => t.id === item.template)?.label || item.template
                })));
                setBatchSummary({
                    total: data.total,
                    success_count: data.success_count,
                    failure_count: data.failure_count
                });
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    text: `Template generation complete: ${data.success_count}/${data.total} successful. Select a template result below to open it.`
                }]);
                setStep(3);
            } else if (isTopicBatch) {
                const res = await fetch(`${API_BASE}/api/generate_batch`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                    body: JSON.stringify({
                        template: selectedTemplateList[0],
                        topics: topicList,
                        tone: brandTone,
                        audience: audience,
                        identity: brandIdentity,
                        needs_image: needsImage,
                        needs_diagram: needsDiagram
                    })
                });

                if (!res.ok) throw new Error("Failed to generate batch");

                const data = await res.json();
                const successful = data.results.filter(item => item.success);
                if (!successful.length) throw new Error("All batch items failed");

                setBatchResults(data.results.map((item) => ({ ...item, label: item.topic })));
                setBatchSummary({
                    total: data.total,
                    success_count: data.success_count,
                    failure_count: data.failure_count
                });
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    text: `Batch generation complete: ${data.success_count}/${data.total} successful. Select a result below to open it.`
                }]);
                setStep(3);
            } else {
                const res = await fetch(`${API_BASE}/api/generate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                    body: JSON.stringify({
                        template: selectedTemplateList[0],
                        topic: topic,
                        tone: brandTone,
                        audience: audience,
                        identity: brandIdentity,
                        needs_image: needsImage,
                        needs_diagram: needsDiagram
                    })
                });

                if (!res.ok) throw new Error("Failed to generate");

                const data = await res.json();
                openGeneratedResult(data, topic, selectedTemplateList[0]);
            }

            if (window.activeLoadInterval) clearInterval(window.activeLoadInterval);
            setIsGenerating(false);
        } catch (err) {
            console.error(err);
            setIsGenerating(false);
            if (window.activeLoadInterval) clearInterval(window.activeLoadInterval);
            setMessages(prev => [...prev, { role: 'assistant', text: 'Generation Failed! Please try again.' }]);
            setTimeout(() => onNavigate('home'), 3000);
        }
    };

    const handleAnswer = (answer) => {
        setMessages(prev => [...prev, { role: 'user', text: answer ? "Yes, please." : "No, thanks." }]);

        if (step === 0) {
            setWantsImage(answer);
            if (hasDiagramTemplate) {
                setTimeout(() => {
                    setMessages(prev => [...prev, { role: 'assistant', text: "Do you need a Napkin AI visual graph mapping for supported templates?" }]);
                    setStep(1);
                }, 600);
            } else {
                setTimeout(() => startGeneration(answer, false), 600);
            }
        } else if (step === 1) {
            setTimeout(() => startGeneration(wantsImage, answer), 600);
        }
    };

    return (
        <div className="home-hub-layout animate-fade-in" style={{ justifyContent: 'center', alignItems: 'center' }}>
            <div className="chatbot-wrapper">
                <div className="chatbot-header">
                    <Sparkles size={20} color="var(--accent-purple)" />
                    <h3>AI Setup Assistant</h3>
                </div>
                <div className="chat-messages">
                    <AnimatePresence>
                        {messages.map((m, i) => (
                            <motion.div
                                key={i}
                                initial={{ opacity: 0, y: 15, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                className={`chat-bubble ${m.role}`}
                            >
                                {m.text}
                            </motion.div>
                        ))}
                    </AnimatePresence>
                    {step === 2 && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="chat-bubble assistant">
                            <div className="chat-loader">
                                <span className="dot"></span><span className="dot"></span><span className="dot"></span>
                            </div>
                            <span style={{ marginLeft: 10, fontSize: '13px', opacity: 0.8 }}>{loadingStep || "Crafting your content..."}</span>
                        </motion.div>
                    )}
                </div>
                {step < 2 && (
                    <motion.div className="chat-options" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                        {step === 1 && hasImageTemplate && (
                            <button className="chat-btn" style={{ background: 'transparent', color: 'var(--text-muted)' }} onClick={() => {
                                setStep(0);
                                setWantsImage(false);
                                setMessages([{ role: 'assistant', text: `You're creating ${selectedTemplateList.length > 1 ? `multiple templates (${selectedTemplateLabel})` : `a ${selectedTemplateLabel || 'content draft'}`}. Do you want AI generated images for the templates that support it?` }]);
                            }}>
                                Wait, go back
                            </button>
                        )}
                        <button className="chat-btn yes-btn" onClick={() => handleAnswer(true)}>Yes, please</button>
                        <button className="chat-btn no-btn" onClick={() => handleAnswer(false)}>No, thanks</button>
                    </motion.div>
                )}
                {step === 3 && (
                    <motion.div className="chat-options" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ flexDirection: 'column', alignItems: 'stretch', gap: '10px' }}>
                        {batchSummary && (
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>
                                {batchSummary.success_count}/{batchSummary.total} completed successfully {batchSummary.failure_count > 0 ? `(${batchSummary.failure_count} failed)` : ''}
                            </div>
                        )}
                        {batchResults.map((item) => (
                            <button
                                key={`${item.index}-${item.topic || item.template}`}
                                className="chat-btn"
                                onClick={() => item.success && openGeneratedResult(item.result, item.topic || topic, item.template || selectedTemplateList[0])}
                                style={{
                                    width: '100%',
                                    textAlign: 'left',
                                    border: item.success ? '1px solid var(--border-color)' : '1px solid #f8caca',
                                    background: item.success ? '#fff' : '#fff8f8',
                                    color: item.success ? 'var(--text-dark)' : '#b42318',
                                    borderRadius: '12px'
                                }}
                            >
                                <strong style={{ display: 'block', marginBottom: '4px' }}>#{item.index + 1} {item.label || item.topic || item.template}</strong>
                                <span style={{ fontSize: '12px', opacity: 0.85 }}>
                                    {item.success ? 'Open this result' : (item.error || 'Failed')}
                                </span>
                            </button>
                        ))}
                    </motion.div>
                )}
            </div>
        </div>
    );
}

// ----------------------------------------------------------------------
function Navbar({ currentPage, onNavigate, selectedTemplate, user, setShowLoginModal, loadHistory, setUser, showUserDetails, setShowUserDetails, batchResults, chatStep, handleBack, handleExport }) {
    const currentTemplateInfo = TEMPLATE_CATEGORIES.find(t => t.id === selectedTemplate);
    const navText = (currentPage !== 'home' && currentTemplateInfo) ? currentTemplateInfo.label : 'Home Hub';
    const [showExportMenu, setShowExportMenu] = useState(false);
    const exportButtonRef = useRef(null);

    if (currentPage === 'template_config') {

        return (
            <motion.header
                className="navbar animate-fade-in"
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
            >
                <div className="logo-section">
                    <div className="logo-icon">
                        <Sparkles size={20} color="#fff" />
                    </div>
                    <span className="logo-text">AI Creative Studio</span>
                </div>

                <nav className="nav-links">
                    <span className="nav-link active" style={{ cursor: 'default' }}>{navText}</span>
                </nav>

                <div className="nav-actions">
                    <button className="back-link-btn" onClick={handleBack}>
                        <ArrowLeft size={16} /> Back to Hub
                    </button>
                    <div style={{ position: 'relative' }}>
                        <button 
                            ref={exportButtonRef}
                            className="publish-btn" 
                            onClick={() => setShowExportMenu(!showExportMenu)}
                        >
                            Export <ChevronDown size={14} />
                        </button>
                        <PortalDropdown 
                            isOpen={showExportMenu} 
                            onClose={() => setShowExportMenu(false)} 
                            triggerRef={exportButtonRef}
                        >
                            <button onMouseDown={() => { handleExport('txt'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.txt (Text File)</button>
                            <button onMouseDown={() => { handleExport('docx'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.docx (Word Document)</button>
                            <button onMouseDown={() => { handleExport('pdf'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.pdf (PDF Document)</button>
                            {selectedTemplate === 'video' && (
                                <button onMouseDown={() => { handleExport('mp4'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.mp4 (Video Format)</button>
                            )}
                        </PortalDropdown>
                    </div>
                    <div className="divider-vertical"></div>
                    <div className="avatar avatar-icon" style={{ border: 'none', boxShadow: 'none', cursor: 'pointer' }} onClick={() => {
                        if (user) setShowUserDetails(true);
                        else setShowLoginModal(true);
                    }}>
                        <User size={20} color="#fff" />
                    </div>
                </div>
            </motion.header>
        );
    }

    if (currentPage === 'email_preview') {
        return (
            <motion.header
                className="navbar animate-fade-in"
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                style={{ background: 'transparent', borderBottom: 'none', padding: '24px 40px' }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div className="logo-section">
                        <div className="logo-icon">
                            <Sparkles size={20} color="#fff" />
                        </div>
                        <span className="logo-text">AI Creative Studio</span>
                    </div>
                    <div className="divider-vertical"></div>
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                        <span style={{ fontSize: '10px', fontWeight: '700', letterSpacing: '1px', color: 'var(--text-muted)', textTransform: 'uppercase', marginRight: '8px' }}>TEMPLATE PREVIEW</span>
                        <span style={{ fontFamily: 'var(--font-serif)', fontSize: '16px', color: 'var(--text-dark)' }}>Blog Intro</span>
                    </div>
                </div>

                <div className="nav-actions">
                    <button style={{ background: 'transparent', border: '1px solid var(--border-color)', padding: '8px 20px', borderRadius: '30px', fontSize: '13px', fontWeight: '500', color: 'var(--text-dark)', cursor: 'pointer' }} onClick={handleBack}>
                        Cancel
                    </button>
                    <div style={{ position: 'relative' }}>
                        <button 
                            ref={exportButtonRef}
                            className="publish-btn" 
                            onClick={() => setShowExportMenu(!showExportMenu)}
                        >
                            Export <ChevronDown size={14} />
                        </button>
                        <PortalDropdown 
                            isOpen={showExportMenu} 
                            onClose={() => setShowExportMenu(false)} 
                            triggerRef={exportButtonRef}
                        >
                            <button onMouseDown={() => { handleExport('txt'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.txt (Text File)</button>
                            <button onMouseDown={() => { handleExport('docx'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.docx (Word Document)</button>
                            <button onMouseDown={() => { handleExport('pdf'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.pdf (PDF Document)</button>
                            {selectedTemplate === 'video' && (
                                <button onMouseDown={() => { handleExport('mp4'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.mp4 (Video Format)</button>
                            )}
                        </PortalDropdown>
                    </div>
                </div>
            </motion.header>
        );
    }

    return (
        <motion.header
            className="navbar animate-fade-in"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
        >
            <div className="logo-section">
                <div className="logo-icon">
                    <Sparkles size={20} color="#fff" />
                </div>
                <span className="logo-text">AI Creative Studio</span>
            </div>

            {currentPage !== 'generation_chat' && (
                <nav className="nav-links">
                    <span className="nav-link active" style={{ cursor: 'default' }}>{navText}</span>
                </nav>
            )}

            <div className="nav-actions">
                {currentPage === 'home' ? (
                    <>
                        <div className="status-badge">
                            <div className="status-dot"></div>
                            Studio Online
                        </div>
                        <button className="icon-button notification-btn" onClick={loadHistory} title="History">
                            <History size={18} color="var(--text-dark)" />
                        </button>
                    </>
                ) : (
                    <>
                        <button className="back-link-btn" onClick={handleBack} style={{ marginRight: '12px' }}>
                            <ArrowLeft size={16} /> Back
                        </button>
                        {currentPage !== 'generation_chat' && (
                            <>
                                <div style={{ position: 'relative' }}>
                                    <button 
                                        ref={exportButtonRef}
                                        className="publish-btn" 
                                        onClick={() => setShowExportMenu(!showExportMenu)}
                                    >
                                        Export <ChevronDown size={14} />
                                    </button>
                                    <PortalDropdown 
                                        isOpen={showExportMenu} 
                                        onClose={() => setShowExportMenu(false)} 
                                        triggerRef={exportButtonRef}
                                    >
                                        <button onMouseDown={() => { handleExport('txt'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.txt (Text File)</button>
                                        <button onMouseDown={() => { handleExport('docx'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.docx (Word Document)</button>
                                        <button onMouseDown={() => { handleExport('pdf'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.pdf (PDF Document)</button>
                                        {selectedTemplate === 'video' && (
                                            <button onMouseDown={() => { handleExport('mp4'); setShowExportMenu(false); }} style={{ display: 'flex', alignItems: 'center', width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '13px', borderRadius: '8px', color: 'var(--text-dark)', transition: 'background 0.2s' }} className="export-menu-item">.mp4 (Video Format)</button>
                                        )}
                                    </PortalDropdown>
                                </div>
                            </>
                        )}
                    </>
                )}
                <button
                    className={`user-hub-btn ${user ? 'is-auth' : 'is-guest'}`}
                    onClick={() => {
                        if (user) {
                            setShowUserDetails(true);
                        } else {
                            setShowLoginModal(true);
                        }
                    }}
                    title={user ? `View profile: ${user.username}` : "Login"}
                >
                    <span className="user-hub-icon">
                        <User size={16} color="#fff" />
                    </span>
                    <span className="user-hub-meta">
                        <span className="user-hub-label">{user ? user.username : 'Sign in'}</span>
                        <span className="user-hub-sub">{user ? 'View profile' : 'Access your workspace'}</span>
                    </span>
                    <ChevronDown size={14} color="var(--text-muted)" />
                </button>
            </div>
        </motion.header>
    );
}

// ----------------------------------------------------------------------
// Home Hub Content
// ----------------------------------------------------------------------
function HomeHub({ onNavigate, selectedTemplate, selectedTemplates, setSelectedTemplate, setSelectedTemplates, toggleTemplateSelection, setGeneratedContent, setGeneratedTopic, setGeneratedImage, setGeneratedImagePrompt, setGeneratedSEO, setGeneratedFrames, setGeneratedDiagram,
    brandTone, setBrandTone, audience, setAudience, brandIdentity, setBrandIdentity, setCustomBatchTasks,
    setBatchResults, setBatchSummary, setChatStep, setChatMessages }) {
    return (
        <>
            <div className="layout">
                <main className="main-content">
                    <HeroSection />
                    <TopicInput
                        onNavigate={onNavigate}
                        selectedTemplate={selectedTemplate}
                        selectedTemplates={selectedTemplates}
                        onClearTemplate={() => {
                            setSelectedTemplate(null);
                            setSelectedTemplates([]);
                        }}
                        onSelectTemplate={setSelectedTemplate}
                        onToggleTemplate={toggleTemplateSelection}
                        setGeneratedContent={setGeneratedContent}
                        setGeneratedTopic={setGeneratedTopic}
                        setGeneratedImage={setGeneratedImage}
                        setGeneratedImagePrompt={setGeneratedImagePrompt}
                        setGeneratedSEO={setGeneratedSEO}
                        setGeneratedFrames={setGeneratedFrames}
                        setGeneratedDiagram={setGeneratedDiagram}
                        brandTone={brandTone}
                        setBrandTone={setBrandTone}
                        audience={audience}
                        setAudience={setAudience}
                        brandIdentity={brandIdentity}
                        setBrandIdentity={setBrandIdentity}
                        setCustomBatchTasks={setCustomBatchTasks}
                        setBatchResults={setBatchResults}
                        setBatchSummary={setBatchSummary}
                        setChatStep={setChatStep}
                        setChatMessages={setChatMessages}
                    />
                    <TemplateLibrary selectedTemplate={selectedTemplate} selectedTemplates={selectedTemplates} onSelectTemplate={setSelectedTemplate} onToggleTemplate={toggleTemplateSelection} />
                </main>

                <aside className="sidebar">
                    <QuoteWidget />
                </aside>
            </div>
            <FAB />
        </>
    );
}

function HeroSection() {
    return (
        <motion.section
            className="hero-section animate-fade-in delay-1"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
        >
            <h1 className="hero-title">Welcome back.</h1>
            <h2 className="hero-subtitle">What shall we create?</h2>
        </motion.section>
    );
}

function TopicInput({
    onNavigate, selectedTemplate, selectedTemplates, onClearTemplate, onSelectTemplate, onToggleTemplate,
    setGeneratedContent, setGeneratedTopic, setGeneratedImage, setGeneratedImagePrompt, setGeneratedSEO, setGeneratedFrames, setGeneratedDiagram,
    brandTone, setBrandTone, audience, setAudience, brandIdentity, setBrandIdentity, setCustomBatchTasks,
    setBatchResults, setBatchSummary, setChatStep, setChatMessages
}) {
    const [btnText, setBtnText] = useState("Initialize Project");
    const [isAdvancedMode, setIsAdvancedMode] = useState(false);
    const [advancedRows, setAdvancedRows] = useState([]);
    const [topicValue, setTopicValue] = useState("");
    const [showTemplatePicker, setShowTemplatePicker] = useState(false);
    const [showBrandSettings, setShowBrandSettings] = useState(false);
    const fileInputRef = useRef(null);

    const handleUploadClick = () => {
        fileInputRef.current.click();
    };

    const [uploadedImage, setUploadedImage] = useState(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [loadingStep, setLoadingStep] = useState("");
    const [analyzedDescription, setAnalyzedDescription] = useState("");
    const [atSearch, setAtSearch] = useState("");

    const handleInputUpdate = (val) => {
        setTopicValue(val);
        const atIndex = val.lastIndexOf('@');
        if (atIndex !== -1) {
            const search = val.slice(atIndex + 1).split(/\s/)[0];
            setAtSearch(search);
            setShowTemplatePicker(true);
        } else {
            setShowTemplatePicker(false);
            setAtSearch("");
        }
    };

    const selectFromAt = (templateId) => {
        if (templateId === 'all') {
            // Select all templates by toggling each one that isn't already selected
            const allTemplateIds = TEMPLATE_CATEGORIES.map(cat => cat.id);
            allTemplateIds.forEach(id => {
                if (!selectedTemplates.includes(id)) {
                    onToggleTemplate(id);
                }
            });
        } else {
            onToggleTemplate(templateId);
        }
        setShowTemplatePicker(false);
        const atIndex = topicValue.lastIndexOf('@');
        const newValue = topicValue.slice(0, atIndex).trim();
        setTopicValue(newValue);
    };

    const selectedTemplateInfo = selectedTemplates.map((id) => TEMPLATE_CATEGORIES.find((cat) => cat.id === id)).filter(Boolean);
    const templateName = selectedTemplateInfo.map((cat) => cat.label).join(', ');

    const handleInitialize = async () => {
        // Reset persistent chat state for a fresh start
        setBatchResults([]);
        setBatchSummary(null);
        setChatStep(0);
        setChatMessages([]);

        if (isAdvancedMode) {
            if (advancedRows.some(r => !r.topic.trim() || !r.template)) {
                setBtnText("Fill all topics");
                setTimeout(() => setBtnText("Initialize Project"), 2500);
                return;
            }
            setBtnText("Engaging AI Engine...");
            setTimeout(() => {
                setBtnText("Initialize Project");
                setCustomBatchTasks(advancedRows);
                onNavigate('generation_chat');
            }, 500);
            return;
        }

        setCustomBatchTasks(null);

        if (!selectedTemplates.length) {
            setBtnText("Select at least one template");
            setTimeout(() => setBtnText("Initialize Project"), 2500);
            return;
        }

        const finalTopic = topicValue.trim() || analyzedDescription;

        if (!finalTopic) {
            setBtnText("Please enter a topic");
            setTimeout(() => setBtnText("Initialize Project"), 2500);
            return;
        }

        setBtnText("Engaging AI Engine...");
        setGeneratedTopic(finalTopic);
        setTimeout(() => {
            setBtnText("Initialize Project");
            onNavigate('generation_chat');
        }, 500);
    };

    return (
        <motion.div
            className={`input-container animate-fade-in delay-2 ${selectedTemplates.length ? 'has-template' : ''}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
        >
            <div className="input-field-wrapper">
                <span className="input-icon">
                    {selectedTemplates.length ? <Megaphone size={20} color="var(--accent-green)" /> : <Sparkles size={20} color="var(--accent-green)" />}
                </span>

                {selectedTemplates.length > 0 && !isAdvancedMode && (
                    <div className="selected-template-tags">
                        {selectedTemplateInfo.map((template) => (
                            <div key={template.id} className="selected-template-tag">
                                <CheckCircle2 size={14} color="var(--accent-green)" />
                                <span>{template.label.toUpperCase()}</span>
                                <button className="remove-template-btn" onClick={() => onToggleTemplate(template.id)}>
                                    <X size={14} color="var(--accent-green)" strokeWidth={3} />
                                </button>
                            </div>
                        ))}
                        <button className="clear-all-template-btn" onClick={() => onClearTemplate()}>
                            Clear all
                        </button>
                    </div>
                )}

                <AnimatePresence>
                    {uploadedImage && (
                        <motion.div
                            className={`input-file-preview ${isAnalyzing ? 'analyzing' : ''}`}
                            initial={{ opacity: 0, scale: 0.8, x: -10 }}
                            animate={{ opacity: 1, scale: 1, x: 0 }}
                            exit={{ opacity: 0, scale: 0.8, x: -10 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                            style={{ marginLeft: selectedTemplates.length ? '4px' : '0' }}
                        >
                            <img src={uploadedImage} alt="Uploaded preview" />
                            {isAnalyzing && (
                                <div className="analysis-overlay">
                                    <div className="discovery-scan-line"></div>
                                </div>
                            )}
                            <button
                                className="remove-preview-btn"
                                onClick={() => {
                                    setUploadedImage(null);
                                    setIsAnalyzing(false);
                                    setAnalyzedDescription("");
                                }}
                            >
                                <X size={10} color="#fff" strokeWidth={3} />
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>

                <AnimatePresence>
                    {isAnalyzing && (
                        <motion.div
                            className="analyzing-status-tag"
                            initial={{ opacity: 0, x: -5 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -5 }}
                            style={{ marginLeft: '8px' }}
                        >
                            <Activity size={12} className="spinning-icon" />
                            <span>ANALYZING...</span>
                        </motion.div>
                    )}
                </AnimatePresence>

                {isAdvancedMode ? (
                    <div style={{ marginLeft: '12px', width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {advancedRows.map((row) => (
                            <div key={row.id} style={{ display: 'flex', gap: '8px', alignItems: 'center', width: '100%' }}>
                                <select
                                    style={{ flex: '0 0 150px', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', background: 'transparent' }}
                                    value={row.template}
                                    onChange={e => setAdvancedRows(advancedRows.map(r => r.id === row.id ? { ...r, template: e.target.value } : r))}
                                >
                                    {TEMPLATE_CATEGORIES.map(t => (
                                        <option key={t.id} value={t.id}>{t.label}</option>
                                    ))}
                                </select>
                                <input
                                    style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', outline: 'none', background: 'transparent', minWidth: '0' }}
                                    placeholder="Enter topic..."
                                    value={row.topic}
                                    onChange={e => setAdvancedRows(advancedRows.map(r => r.id === row.id ? { ...r, topic: e.target.value } : r))}
                                />

                                <button
                                    onClick={() => {
                                        if (advancedRows.length === 1) setIsAdvancedMode(false);
                                        else setAdvancedRows(advancedRows.filter(r => r.id !== row.id));
                                    }}
                                    style={{ flex: '0 0 auto', padding: '10px', color: '#e74c3c', background: 'transparent' }}
                                >
                                    <X size={16} />
                                </button>
                            </div>
                        ))}
                    </div>
                ) : (<textarea
                    value={topicValue}
                    onChange={(e) => handleInputUpdate(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            handleInitialize();
                        }
                    }}
                    placeholder={selectedTemplates.length ? `Enter topic for ${templateName}...` : "Welcome back. What shall we create? (Type @ to add templates)"}
                    className="topic-input"
                    rows={1}
                    style={{}}
                />
                )}


                <AnimatePresence>
                    {showTemplatePicker && (
                        <motion.div
                            className="at-template-picker"
                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        >
                            <div className="picker-header">SELECT TEMPLATE</div>

                            {/* Special "Select All" option for @all command */}
                            {"all".includes(atSearch.toLowerCase()) && atSearch.length > 0 && (
                                <button
                                    className="picker-item"
                                    onClick={() => selectFromAt('all')}
                                    style={{ background: 'var(--accent-gradient)', color: 'white' }}
                                >
                                    <div className="picker-item-icon">
                                        <Grid size={16} />
                                    </div>
                                    <div className="picker-item-details">
                                        <div className="picker-item-label">Select All Templates</div>
                                        <div className="picker-item-category">ALL TEMPLATES • {TEMPLATE_CATEGORIES.length} ITEMS</div>
                                    </div>
                                </button>
                            )}

                            {TEMPLATE_CATEGORIES
                                .filter(cat =>
                                    cat.label.toLowerCase().includes(atSearch.toLowerCase()) ||
                                    cat.id.toLowerCase().includes(atSearch.toLowerCase())
                                )
                                .map(cat => (
                                    <button
                                        key={cat.id}
                                        className="picker-item"
                                        onClick={() => selectFromAt(cat.id)}
                                    >
                                        <div className="picker-item-icon">{cat.icon}</div>
                                        <div className="picker-item-details">
                                            <div className="picker-item-label">{cat.label}</div>
                                            <div className="picker-item-category">{cat.category}</div>
                                        </div>
                                    </button>
                                ))}

                            {TEMPLATE_CATEGORIES.filter(cat =>
                                cat.label.toLowerCase().includes(atSearch.toLowerCase()) ||
                                cat.id.toLowerCase().includes(atSearch.toLowerCase())
                            ).length === 0 && !("all".includes(atSearch.toLowerCase())) && (
                                    <div className="picker-item-details" style={{ padding: '12px', textAlign: 'center' }}>
                                        <div className="picker-item-category">No templates found for "{atSearch}"</div>
                                    </div>
                                )}
                        </motion.div>
                    )}
                </AnimatePresence>

                <motion.button
                    className="analyze-plus-btn"
                    whileHover={{ scale: 1.1, backgroundColor: 'var(--surface-off)' }}
                    whileTap={{ scale: 0.9 }}
                    title="Brand Settings"
                    onClick={() => setShowBrandSettings(!showBrandSettings)}
                    style={{ marginRight: '8px', color: showBrandSettings ? 'var(--accent-green)' : 'var(--text-muted)' }}
                >
                    <Settings size={18} />
                </motion.button>

                <motion.button
                    className="analyze-plus-btn"
                    whileHover={{ scale: 1.1, backgroundColor: 'var(--surface-off)' }}
                    whileTap={{ scale: 0.9 }}
                    title="Analyze Image"
                    onClick={handleUploadClick}
                >
                    <Plus size={18} />
                </motion.button>

                <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    accept="image/*"
                    onChange={async (e) => {
                        const file = e.target.files[0];
                        if (file) {
                            console.log("Analyzing image:", file.name);
                            setIsAnalyzing(true);

                            // Create a local preview
                            const reader = new FileReader();
                            reader.onloadend = () => {
                                setUploadedImage(reader.result);
                            };
                            reader.readAsDataURL(file);

                            const formData = new FormData();
                            formData.append("file", file);

                            try {
                                const res = await fetch(`${API_BASE}/api/analyze`, {
                                    method: "POST",
                                    body: formData
                                });

                                const data = await res.json();
                                if (!res.ok) {
                                    throw new Error(data.detail || "Analysis failed");
                                }

                                setAnalyzedDescription(data.description);
                            } catch (err) {
                                console.error(err);
                                setBtnText(err.message.includes("limit") ? "API Rate Limit" : "Analysis Error");
                                setTimeout(() => setBtnText("Initialize Project"), 3000);
                            } finally {
                                setIsAnalyzing(false);
                            }
                        }
                    }}
                />

                <motion.button
                    className={`primary-button inline-btn ${selectedTemplates.length ? 'dark-btn' : ''}`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleInitialize}
                    style={btnText !== "Initialize Project" ? { backgroundColor: "#e74c3c" } : {}}
                >
                    <div className="inline-btn-text">
                        <span>{btnText === "Initialize Project" ? "Initialize" : btnText}</span>
                        {btnText === "Initialize Project" && <span>Project</span>}
                    </div>
                    {btnText === "Initialize Project" && <ArrowRight size={18} />}
                </motion.button>
            </div>

            {selectedTemplates.length > 1 && (
                <div style={{ padding: '8px 12px', display: 'flex', justifyContent: 'flex-start' }}>
                    <button
                        onClick={() => {
                            if (!isAdvancedMode) {
                                setIsAdvancedMode(true);
                                setAdvancedRows([
                                    { id: Date.now(), template: selectedTemplates[0] || 'linkedin', topic: topicValue.trim(), needsImage: false },
                                    { id: Date.now() + 1, template: selectedTemplates[1] || selectedTemplates[0] || 'linkedin', topic: '', needsImage: false }
                                ]);
                            } else {
                                setAdvancedRows([...advancedRows, { id: Date.now(), template: selectedTemplates[0] || TEMPLATE_CATEGORIES[0].id, topic: '', needsImage: false }]);
                            }
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', color: 'var(--accent-purple)', fontWeight: 'bold', background: 'transparent', padding: '4px 8px', borderRadius: '8px', cursor: 'pointer' }}
                    >
                        <Plus size={14} /> Add another topic
                    </button>
                </div>
            )}

            <AnimatePresence>
                {loadingStep && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="loading-step-container"
                        style={{
                            textAlign: 'center',
                            marginTop: '16px',
                            color: 'var(--accent-orange)',
                            fontSize: '13px',
                            fontWeight: '600',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                    >
                        <RefreshCw size={14} className="spinning-icon" style={{ marginRight: '8px' }} />
                        {loadingStep}
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {analyzedDescription && !isAnalyzing && (
                    <motion.div
                        className="analysis-overview-container"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        <div className="analysis-overview-header">
                            <Lightbulb size={14} color="var(--accent-orange)" />
                            <span className="analysis-overview-label">Visual Inspiration Found</span>
                        </div>
                        <p className="analysis-overview-text">
                            {analyzedDescription}
                        </p>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {showBrandSettings && (
                    <motion.div
                        className="brand-settings-drawer"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        style={{ overflow: 'hidden', padding: '0 16px' }}
                    >
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', padding: '24px 0', borderTop: '1px solid var(--border-light)' }}>
                            <div className="setting-group">
                                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: 'var(--text-light)', marginBottom: '8px', letterSpacing: '0.5px' }}>TONE OF VOICE</label>
                                <select
                                    className="brand-select"
                                    value={brandTone}
                                    onChange={(e) => setBrandTone(e.target.value)}
                                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-light)', background: '#fff', fontSize: '13px', outline: 'none' }}
                                >
                                    <option>Professional</option>
                                    <option>Witty & Humorous</option>
                                    <option>Empathetic & Warm</option>
                                    <option>Bold & Disruptive</option>
                                    <option>Academic & Structured</option>
                                </select>
                            </div>
                            <div className="setting-group">
                                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: 'var(--text-light)', marginBottom: '8px', letterSpacing: '0.5px' }}>TARGET AUDIENCE</label>
                                <input
                                    type="text"
                                    placeholder="e.g. CMOs, Tech Founders..."
                                    className="brand-input"
                                    value={audience}
                                    onChange={(e) => setAudience(e.target.value)}
                                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-light)', background: '#fff', fontSize: '13px', outline: 'none' }}
                                />
                            </div>
                            <div className="setting-group">
                                <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: 'var(--text-light)', marginBottom: '8px', letterSpacing: '0.5px' }}>BRAND IDENTITY</label>
                                <input
                                    type="text"
                                    placeholder="Describe your brand essence..."
                                    className="brand-input"
                                    value={brandIdentity}
                                    onChange={(e) => setBrandIdentity(e.target.value)}
                                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-light)', background: '#fff', fontSize: '13px', outline: 'none' }}
                                />
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {
                selectedTemplates.length ? (
                    <div className="input-container-hint">
                        Targets: <em>{templateName}</em> — edit the topic above and click Initialize.
                    </div>
                ) : (
                    <div className="input-footer" style={{ marginTop: '16px' }}>
                        <span className="input-hint">Describe the core concept to initialize the studio workspace.</span>
                    </div>
                )
            }
        </motion.div >
    );
}

// ── Template data ──────────────────────────────────────────────────────────
export const TEMPLATE_CATEGORIES = [
    {
        id: 'linkedin',
        label: 'LinkedIn Post',
        category: 'AI CONTENT CREATION',
        count: '12 Templates',
        icon: <FileText size={16} />,
        logo: <Linkedin size={36} color="#0a66c2" strokeWidth={1.5} />,
        logoImageUrl: 'https://cdn-icons-png.flaticon.com/512/174/174857.png',
        photos: [
            'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1512486130939-2c4f79935e4f?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=400&h=400&q=80',
        ],
    },
    {
        id: 'ad_copy',
        label: 'Ad Copy',
        category: 'AI CONTENT CREATION',
        count: '8 Templates',
        icon: <Rocket size={16} />,
        logo: <Rocket size={36} color="#e74c3c" strokeWidth={1.5} />,
        logoImageUrl: 'https://cdn-icons-png.flaticon.com/512/1006/1006626.png',
        photos: [
            'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1491553895911-0055eca6402d?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1585386959984-a4155224a1ad?auto=format&fit=crop&w=400&h=400&q=80',
        ],
    },
    {
        id: 'email',
        label: 'Blog Intro',
        category: 'AI CONTENT CREATION',
        count: '6 Templates',
        icon: <FileText size={16} />,
        logo: <FileText size={36} color="#f39c12" strokeWidth={1.5} />,
        logoImageUrl: '/assets/blog-logo.png',
        photos: [
            'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1449247709967-d4461a6a6103?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1501504905252-473c47e087f8?auto=format&fit=crop&w=400&h=400&q=80',
        ],
    },
    {
        id: 'brand',
        label: 'Email',
        category: 'AI CONTENT CREATION',
        count: '9 Templates',
        icon: <PenTool size={16} />,
        logo: <Mail size={36} color="#9b59b6" strokeWidth={1.5} />,
        logoImageUrl: 'https://cdn-icons-png.flaticon.com/512/732/732200.png',
        photos: [
            'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1557200134-90327ee9fafa?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1579275542618-a1dfed5f54ba?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?auto=format&fit=crop&w=400&h=400&q=80',
        ],
    },
    {
        id: 'video',
        label: 'Cinematic Ad',
        category: 'AI VIDEO STORYBOARD',
        count: 'New Feature',
        icon: <Zap size={16} />,
        logo: <Megaphone size={36} color="var(--accent-orange)" strokeWidth={1.5} />,
        logoImageUrl: 'https://cdn-icons-png.flaticon.com/512/1179/1179069.png',
        photos: [
            'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1460353581641-37baddab0fa2?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=400&h=400&q=80',
            'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=400&h=400&q=80',
        ],
    },
];

// Arc segment positions (fan/semi-circle layout like the Dribbble shot)
// Each segment is placed at a specific angle to create the fan effect
const ARC_POSITIONS = [
    { top: '2%', right: '-8%', rotate: '-38deg', scale: 0.88 },
    { top: '22%', right: '-5%', rotate: '-12deg', scale: 1.0 },
    { top: '50%', right: '-4%', rotate: '14deg', scale: 0.94 },
    { top: '72%', right: '-7%', rotate: '38deg', scale: 0.82 },
];

// ── Drum item height + gap in px ──────────────────────────────────────────
const DRUM_ITEM_H = 72;
const DRUM_GAP = 12;
const DRUM_STEP = DRUM_ITEM_H + DRUM_GAP; // 108 px per slot

function TemplateLibrary({ selectedTemplate, selectedTemplates, onSelectTemplate, onToggleTemplate }) {
    const n = TEMPLATE_CATEGORIES.length;

    // `drumY` is the raw translateY of the drum track (0 = item 0 centred)
    // Snapped position for idx: drumY = -idx * DRUM_STEP
    const [drumY, setDrumY] = React.useState(0);
    const [activeIdx, setActiveIdx] = React.useState(0);
    const [isDragging, setIsDragging] = React.useState(false);
    const [dragAnchorY, setDragAnchorY] = React.useState(0);   // clientY at drag start
    const [dragAnchorDrum, setDragAnchorDrum] = React.useState(0); // drumY at drag start

    const drumRef = React.useRef(null);
    const snapTimer = React.useRef(null);

    // Clamp + snap helpers
    const clamp = (y) => Math.min(0, Math.max(-(n - 1) * DRUM_STEP, y));
    const snapY = (y) => -Math.round(-y / DRUM_STEP) * DRUM_STEP;
    const idxFromY = (y) => Math.min(n - 1, Math.max(0, Math.round(-y / DRUM_STEP)));

    const commitSnap = React.useCallback((rawY) => {
        const snapped = snapY(clamp(rawY));
        const idx = idxFromY(snapped);
        setDrumY(snapped);
        setActiveIdx(idx);
        onSelectTemplate(TEMPLATE_CATEGORIES[idx].id);
    }, [onSelectTemplate, n]);

    // ── Mouse wheel ──────────────────────────────────────────────────────
    React.useEffect(() => {
        const el = drumRef.current;
        if (!el) return;
        const handler = (e) => {
            e.preventDefault();
            setDrumY(prev => {
                const next = clamp(prev - e.deltaY * 0.45);
                clearTimeout(snapTimer.current);
                snapTimer.current = setTimeout(() => commitSnap(next), 200);
                return next;
            });
        };
        el.addEventListener('wheel', handler, { passive: false });
        return () => { el.removeEventListener('wheel', handler); clearTimeout(snapTimer.current); };
    }, [commitSnap]);

    // ── Drag ─────────────────────────────────────────────────────────────
    const handleMouseDown = (e) => {
        setIsDragging(true);
        setDragAnchorY(e.clientY);
        setDragAnchorDrum(drumY);
    };
    React.useEffect(() => {
        if (!isDragging) return;
        const move = (e) => setDrumY(clamp(dragAnchorDrum + (e.clientY - dragAnchorY)));
        const up = () => { setIsDragging(false); commitSnap(drumY); };
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
        return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    }, [isDragging, dragAnchorY, dragAnchorDrum, drumY, commitSnap]);

    // ── Arrow keys ───────────────────────────────────────────────────────
    React.useEffect(() => {
        const handler = (e) => {
            if (e.key === 'ArrowDown') goTo(Math.min(n - 1, activeIdx + 1));
            else if (e.key === 'ArrowUp') goTo(Math.max(0, activeIdx - 1));
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [activeIdx, n]);

    const goTo = (idx) => {
        const y = -idx * DRUM_STEP;
        setDrumY(y);
        setActiveIdx(idx);
        onSelectTemplate(TEMPLATE_CATEGORIES[idx].id);
    };

    // Per-item visual weight based on distance from drum centre
    // During drag the "live centre" is -drumY / DRUM_STEP
    const liveCentre = -drumY / DRUM_STEP;
    const itemStyle = (idx) => {
        const dist = Math.abs(idx - liveCentre);
        return {
            scale: dist < 0.5 ? 1 : Math.max(0.68, 1 - dist * 0.17),
            opacity: dist < 0.5 ? 1 : Math.max(0.22, 1 - dist * 0.38),
            zIndex: dist < 0.5 ? 2 : 1,
        };
    };

    const activeCategory = TEMPLATE_CATEGORIES[activeIdx];

    return (
        <motion.section
            className="template-section animate-fade-in delay-3"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
        >
            <div className="section-header">
                <div>
                    <h3 className="section-title">Template Library</h3>
                    <p className="section-subtitle">
                        Scroll or drag the wheel &nbsp;
                        <kbd className="dial-kbd">↑</kbd>&nbsp;<kbd className="dial-kbd">↓</kbd>&nbsp;
                        keys also work. <strong>Double-click</strong> to select.
                    </p>
                </div>
                <a href="#" className="browse-link" onClick={e => e.preventDefault()}>Browse All</a>
            </div>

            <motion.div
                className="album-landscape-shell"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.3 }}
            >
                {/* ── LEFT: Drum Wheel Panel ── */}
                <div
                    ref={drumRef}
                    className={`album-arc-panel${isDragging ? ' is-dragging' : ''}`}
                    onMouseDown={handleMouseDown}
                    style={{ cursor: isDragging ? 'grabbing' : 'ns-resize', userSelect: 'none' }}
                >
                    {/* Category label list */}
                    <div className="arc-category-list">
                        {TEMPLATE_CATEGORIES.map((cat, idx) => {
                            const isTemplateSelected = selectedTemplates.includes(cat.id);
                            return (
                                <div
                                    key={cat.id}
                                    className={`arc-category-item ${activeIdx === idx ? 'active' : ''} ${isTemplateSelected ? 'is-selected' : ''}`}
                                    onClick={() => goTo(idx)}
                                    onDoubleClick={() => onToggleTemplate(cat.id)}
                                >
                                    <motion.div
                                        className="arc-category-icon"
                                        animate={activeIdx === idx
                                            ? { scale: 1.1, backgroundColor: 'var(--accent-orange)', color: '#fff' }
                                            : { scale: 1, backgroundColor: 'transparent', color: 'var(--text-muted)' }
                                        }
                                        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                                    >
                                        {cat.icon}
                                    </motion.div>
                                    <motion.span
                                        className="arc-category-label"
                                        animate={activeIdx === idx ? { color: 'var(--text-dark)', fontWeight: 700 } : { color: 'var(--text-light)', fontWeight: 500 }}
                                        transition={{ duration: 0.18 }}
                                    >
                                        {cat.label}
                                    </motion.span>
                                    {isTemplateSelected && (
                                        <span className="arc-selected-check"><Check size={12} /></span>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* ── Vertical Drum Wheel ── */}
                    <div className="drum-viewport">
                        {/* Active-slot highlight band */}
                        <div className="drum-active-band" />

                        {/* Sliding track */}
                        <div
                            className="drum-track"
                            style={{ transform: `translateX(-50%) translateY(calc(-48px + ${drumY}px))` }}
                        >

                            {TEMPLATE_CATEGORIES.map((cat, idx) => {
                                const { scale, opacity, zIndex } = itemStyle(idx);
                                const isActive = activeIdx === idx;
                                const isTemplateSelected = selectedTemplates.includes(cat.id);
                                return (
                                    <motion.div
                                        key={cat.id}
                                        className="drum-item-scaler"
                                        animate={{ scale, opacity }}
                                        transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                                        style={{ zIndex }}
                                        onClick={() => goTo(idx)}
                                        onDoubleClick={() => onToggleTemplate(cat.id)}
                                    >
                                        {/* Inner clip div — border-radius here is never touched by framer-motion */}
                                        <div className={`drum-item${isActive ? ' active' : ''} ${isTemplateSelected ? 'is-selected' : ''}`}>
                                            <div className="drum-logo-box">
                                                <img
                                                    src={cat.logoImageUrl}
                                                    alt={cat.label}
                                                    style={{ width: '42px', height: '42px', objectFit: 'contain' }}
                                                    draggable={false}
                                                />
                                            </div>
                                            {isActive && <div className="drum-item-ring" />}
                                            {isTemplateSelected && (
                                                <div className="drum-selected-badge">
                                                    <Check size={10} strokeWidth={3} />
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                );
                            })}

                        </div>

                        {/* Fade masks top + bottom */}
                        <div className="drum-fade-top" />
                        <div className="drum-fade-bottom" />

                        {/* Scroll hint chevrons */}
                        <div className="drum-scroll-hint">
                            <motion.div animate={{ y: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}>
                                <ChevronDown size={11} />
                            </motion.div>
                        </div>
                    </div>

                    {/* Bottom bar */}
                    <div className="arc-active-info">
                        <AnimatePresence mode="wait">
                            <motion.span
                                key={activeCategory.count}
                                className="arc-count-badge"
                                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.15 }}
                            >
                                {activeCategory.count}
                            </motion.span>
                        </AnimatePresence>
                        <div className="arc-icon-row">
                            <button className="arc-icon-btn" title="Previous" onClick={() => goTo(Math.max(0, activeIdx - 1))}><ArrowLeft size={11} /></button>
                            <button className="arc-icon-btn" title="Next" onClick={() => goTo(Math.min(n - 1, activeIdx + 1))}><ArrowRight size={11} /></button>
                            <button className="arc-icon-btn" title="Share"><Send size={11} /></button>
                        </div>
                    </div>
                </div>

                {/* ── RIGHT: 2×2 Photo Grid ── */}
                <div className="album-grid-panel">
                    <div className="album-grid-header">
                        <AnimatePresence mode="wait">
                            <motion.span
                                key={activeCategory.id}
                                className="album-grid-title"
                                initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }}
                                transition={{ duration: 0.25 }}
                            >
                                {activeCategory.label}.
                            </motion.span>
                        </AnimatePresence>
                        <span className="album-grid-count">{activeCategory.count}</span>
                    </div>

                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeCategory.id + '-grid'}
                            className="album-photo-grid"
                            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.3, ease: [0.25, 0.8, 0.25, 1] }}
                        >
                            {activeCategory.photos.map((src, pIdx) => {
                                return (
                                    <motion.div
                                        key={pIdx}
                                        className="album-photo-cell"
                                        initial={{ opacity: 0, scale: 0.9 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        transition={{ duration: 0.28, delay: pIdx * 0.055 }}
                                        onDoubleClick={() => onToggleTemplate(activeCategory.id)}
                                    >
                                        <img src={src} alt={`${activeCategory.label} ${pIdx + 1} `} draggable={false} />
                                        <div className="album-photo-overlay">
                                            <span className="album-overlay-label">{activeCategory.label}</span>
                                            <span className="album-overlay-sublabel">{activeCategory.category}</span>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </motion.div>
                    </AnimatePresence>

                    {/* ── Use Template Action Button ── */}
                    <div className="album-grid-actions">
                        <motion.button
                            className={`album-select-template-btn ${selectedTemplates.includes(activeCategory.id) ? 'is-selected' : ''}`}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => onToggleTemplate(activeCategory.id)}
                        >
                            {selectedTemplates.includes(activeCategory.id)
                                ? <><Check size={14} /> Selected</>
                                : <><Plus size={14} /> Use Template</>}
                        </motion.button>
                    </div>

                    <div className="album-pagination">
                        {TEMPLATE_CATEGORIES.map((_, i) => (
                            <motion.div
                                key={i}
                                className={`album-page-dot${i === activeIdx ? ' active' : ''}`}
                                onClick={() => goTo(i)}
                                whileHover={{ scale: 1.5 }}
                                style={{ cursor: 'pointer' }}
                            />
                        ))}
                    </div>
                </div>
            </motion.div>
        </motion.section>
    );
}

function TemplateCard({ id, icon, title, description, category, delay, isSelected, onSelect }) {
    return (
        <motion.div
            className={`template-card ${isSelected ? 'selected' : ''}`}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay }}
            whileHover={{ y: -5, boxShadow: 'var(--shadow-hover)' }}
            onClick={() => onSelect(isSelected ? null : id)}
            style={{ cursor: 'pointer' }}
        >
            <div className="card-icon-wrapper">{icon}</div>
            <h4 className="card-title">{title}</h4>
            <p className="card-desc">{description}</p>
            <div className="card-footer">
                <span className="card-category">{category}</span>
                <button className={`card-action-btn ${isSelected ? 'selected-btn' : ''}`}>
                    {isSelected ? 'Selected' : 'Use Template'}
                </button>
            </div>
        </motion.div>
    );
}





// ----------------------------------------------------------------------
// Template Config Page
// ----------------------------------------------------------------------
function TemplateConfigPage({ selectedTemplate, onNavigate, onBack, generatedContent, generatedImage, imagePrompt, seo, brandTone, generatedDiagram, topic, isAIEditing, setIsAIEditing }) {
    const [isEditing, setIsEditing] = useState(false);
    const [currentContent, setCurrentContent] = useState(generatedContent);
    const editorRef = useRef(null);
    const [localImage, setLocalImage] = useState(null);
    const [localImagePrompt, setLocalImagePrompt] = useState('');
    const [editablePrompt, setEditablePrompt] = useState('');
    const [isGeneratingImage, setIsGeneratingImage] = useState(false);

    const handleGenerateImage = async (customPrompt) => {
        setIsGeneratingImage(true);
        try {
            const body = { topic: topic || 'creative content', template: selectedTemplate };
            if (typeof customPrompt === 'string' && customPrompt.trim()) body.custom_prompt = customPrompt;
            const res = await fetch(`${API_BASE}/api/generate_image`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            if (res.ok) {
                const data = await res.json();
                setLocalImage(data.image_url);
                setLocalImagePrompt(data.image_prompt);
                setEditablePrompt(data.image_prompt || '');
            }
        } catch (e) { console.error(e); }
        setIsGeneratingImage(false);
    };

    const handleRegenerateImage = () => {
        if (editablePrompt.trim()) {
            handleGenerateImage(editablePrompt.trim());
        }
    };

    const handleAIEdit = async (instruction) => {
        const selection = window.getSelection();
        const selectedText = selection.toString();

        if (!selectedText) {
            alert("Please select some text to edit first!");
            return;
        }

        setIsAIEditing(true);

        try {
            const res = await fetch(`${API_BASE}/api/edit`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: selectedText,
                    instruction: instruction,
                    tone: brandTone
                })
            });

            if (res.ok) {
                const data = await res.json();
                const updatedText = data.revised_text;

                // Replace selected text in contentEditable
                const range = selection.getRangeAt(0);
                range.deleteContents();
                range.insertNode(document.createTextNode(updatedText));

                // Update internal state
                if (editorRef.current) {
                    setCurrentContent(editorRef.current.innerText);
                }
            } else {
                const error = await res.json();
                alert(`AI editing failed: ${error.detail || 'Unknown error'}`);
            }
        } catch (err) {
            console.error('AI Edit Error:', err);
            alert(`AI editing failed: ${err.message || 'Network error'}`);
        } finally {
            setIsAIEditing(false);
        }
    };

    // Basic splitting for formatting in the editable div
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(currentContent).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    const contentLines = currentContent
        ? currentContent.split('\n\n').filter(p => p.trim() !== '')
        : [];

    return (
        <div className="template-config-layout animate-fade-in delay-1">
            <div className="template-preview-panel">
                <div className="preview-header">
                    <span className="live-preview-badge">LIVE PREVIEW</span>
                    <div className="preview-title-row">
                        <h2 className="preview-title">{selectedTemplate === 'ad_copy' ? 'Ad Copy' : 'LinkedIn Post'}</h2>
                        <div className="preview-actions">
                            <button
                                className={`copy-content-btn ${copied ? 'copied' : ''}`}
                                onClick={handleCopy}
                                title="Copy content to clipboard"
                            >
                                {copied ? <Check size={14} /> : <Copy size={14} />}
                                {copied ? 'Copied!' : 'Copy'}
                            </button>
                            <button className="icon-button-small"><Maximize size={18} /></button>
                        </div>
                    </div>
                </div>

                <div
                    ref={editorRef}
                    className="document-preview-card"
                    contentEditable={true}
                    suppressContentEditableWarning={true}
                    onFocus={() => setIsEditing(true)}
                    onBlur={() => {
                        setIsEditing(false);
                        if (editorRef.current) setCurrentContent(editorRef.current.innerText);
                    }}
                    style={{ outline: 'none', cursor: 'text' }}
                    data-placeholder={currentContent ? "" : "Start typing your document..."}
                >
                    {contentLines.length > 0 ? (
                        contentLines.map((line, idx) => (
                            <p key={idx} style={{ marginBottom: "16px", whiteSpace: "pre-wrap" }}>{line}</p>
                        ))
                    ) : null}
                </div>

                {generatedDiagram && (
                    <div className="document-preview-card" style={{ marginTop: '24px' }}>
                        <h4 style={{ marginBottom: '16px', fontSize: '14px', color: 'var(--text-dark)', fontWeight: '600' }}>AI Visual Graph Mapping</h4>
                        <img src={generatedDiagram} alt="Napkin AI Graph" style={{ maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto' }} />
                    </div>
                )}


                <AIEditToolbar onEdit={handleAIEdit} isLoading={isAIEditing} />
            </div>

            <div className="template-settings-panel">
                <div className="seo-integration-section" style={{ marginBottom: '32px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                        <TrendingUp size={16} color="var(--accent-green)" />
                        <span className="settings-label" style={{ marginBottom: 0 }}>AI CONTENT ANALYSIS</span>
                    </div>
                    <SEOScoreCard seo={seo} />
                </div>


                {generatedImage || localImage ? (
                    <div className="settings-section">
                        <span className="settings-label">GENERATED IMAGE</span>
                        <img
                            src={localImage || generatedImage}
                            alt="AI Generated Visual"
                            style={{
                                width: '100%',
                                height: 'auto',
                                borderRadius: 'var(--radius-md)',
                                display: 'block',
                                boxShadow: 'var(--shadow-md)',
                                marginTop: '8px',
                            }}
                        />
                        <div style={{ marginTop: '12px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                                <Wand2 size={13} color="var(--accent-green)" />
                                <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: 'var(--text-light)', textTransform: 'uppercase' }}>Image Prompt</span>
                            </div>
                            <textarea
                                value={editablePrompt || localImagePrompt || imagePrompt || ''}
                                onChange={(e) => setEditablePrompt(e.target.value)}
                                rows={3}
                                style={{
                                    width: '100%',
                                    padding: '10px 12px',
                                    borderRadius: '10px',
                                    border: '1px solid var(--border-color)',
                                    fontSize: '12px',
                                    lineHeight: '1.5',
                                    color: 'var(--text-main)',
                                    background: '#fafafa',
                                    resize: 'vertical',
                                    fontFamily: 'inherit',
                                    outline: 'none',
                                    boxSizing: 'border-box',
                                }}
                                placeholder="Describe the image you want to generate..."
                            />
                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={handleRegenerateImage}
                                disabled={isGeneratingImage}
                                style={{
                                    marginTop: '8px',
                                    width: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    padding: '10px 16px',
                                    borderRadius: '10px',
                                    border: 'none',
                                    background: 'linear-gradient(135deg, var(--accent-green) 0%, #219a52 100%)',
                                    color: 'white',
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    cursor: isGeneratingImage ? 'not-allowed' : 'pointer',
                                    opacity: isGeneratingImage ? 0.7 : 1,
                                }}
                            >
                                {isGeneratingImage ? (
                                    <><Loader2 size={14} className="spinning-icon" /> Generating...</>
                                ) : (
                                    <><RefreshCw size={14} /> Re-generate Image</>
                                )}
                            </motion.button>
                        </div>
                    </div>
                ) : (
                    <div className="settings-section">
                        <span className="settings-label">VISUAL CONTENT</span>
                        <motion.button
                            className="generate-image-btn"
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => handleGenerateImage()}
                            disabled={isGeneratingImage}
                        >
                            {isGeneratingImage ? (
                                <>
                                    <Loader2 size={18} className="spinning-icon" />
                                    <span>Generating Image...</span>
                                </>
                            ) : (
                                <>
                                    <Wand2 size={18} />
                                    <span>Generate Image for Content</span>
                                </>
                            )}
                        </motion.button>
                    </div>
                )}


            </div>
        </div>
    );
}


// ----------------------------------------------------------------------
// Email Sequence Template Preview Page
// ----------------------------------------------------------------------
function EmailPreviewPage({ onNavigate, onBack, generatedContent, topic, generatedImage, imagePrompt, seo, brandTone, generatedDiagram, isAIEditing, setIsAIEditing, user }) {
    const [currentContent, setCurrentContent] = useState(generatedContent);
    const editorRef = useRef(null);
    const [copied, setCopied] = useState(false);
    const [localImage, setLocalImage] = useState(null);
    const [isGeneratingImage, setIsGeneratingImage] = useState(false);

    const handleGenerateImage = async () => {
        setIsGeneratingImage(true);
        try {
            const res = await fetch(`${API_BASE}/api/generate_image`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ topic: topic || 'creative content', template: 'email' })
            });
            if (res.ok) {
                const data = await res.json();
                setLocalImage(data.image_url);
            }
        } catch (e) { console.error(e); }
        setIsGeneratingImage(false);
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(currentContent).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    const handleAIEdit = async (instruction) => {
        const selection = window.getSelection();
        const selectedText = selection.toString();

        if (!selectedText) {
            alert("Please select some text to edit first!");
            return;
        }

        setIsAIEditing(true);

        try {
            const res = await fetch(`${API_BASE}/api/edit`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: selectedText,
                    instruction: instruction,
                    tone: brandTone
                })
            });

            if (res.ok) {
                const data = await res.json();
                const updatedText = data.revised_text;
                const range = selection.getRangeAt(0);
                range.deleteContents();
                range.insertNode(document.createTextNode(updatedText));
                if (editorRef.current) setCurrentContent(editorRef.current.innerText);
            } else {
                const error = await res.json();
                alert(`AI editing failed: ${error.detail || 'Unknown error'}`);
            }
        } catch (err) {
            console.error('AI Edit Error:', err);
            alert(`AI editing failed: ${err.message || 'Network error'}`);
        } finally {
            setIsAIEditing(false);
        }
    };

    const parts = currentContent ? currentContent.split('\n\n').filter(p => p.trim() !== '') : [];

    // Fall back to defaults if we didn't receive enough paragraphs
    let hookText = parts.length > 0 ? parts[0] : "Welcome to the future of content.";
    let thesisText = parts.length > 1 ? parts.slice(1).join('\n\n') : "Exploring the depths of creativity.";

    // Extract the first letter for the drop cap
    const firstLetter = hookText.charAt(0);
    const restOfHook = hookText.slice(1);

    return (
        <div className="email-preview-layout animate-fade-in delay-1">
            <div className="email-document-card">
                <div className="doc-watermark">
                    <span>MOCKUP GENERATED PREVIEW</span>
                </div>

                <div
                    ref={editorRef}
                    className="doc-content"
                    contentEditable={true}
                    suppressContentEditableWarning={true}
                    onBlur={() => {
                        if (editorRef.current) setCurrentContent(editorRef.current.innerText);
                    }}
                    style={{ outline: 'none', cursor: 'text' }}
                >
                    <div className="doc-category" contentEditable={false}>GENERATED BLOG FORMAT</div>
                    <h1 className="doc-hero-title">{topic && topic.trim() !== '' ? topic : <><span style={{ fontWeight: 400 }}>The Architecture of</span><br /><em>Invisible Intent</em></>}</h1>

                    {(generatedImage || localImage) ? (
                        <div className="doc-hero-image" contentEditable={false} style={{ margin: '24px 0', borderRadius: '12px', overflow: 'hidden' }}>
                            <img src={localImage || generatedImage} alt="Generated Visual" style={{ width: '100%', height: 'auto', display: 'block' }} />
                        </div>
                    ) : (
                        <div contentEditable={false} style={{ margin: '24px 0' }}>
                            <motion.button
                                className="generate-image-btn"
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => handleGenerateImage()}
                                disabled={isGeneratingImage}
                            >
                                {isGeneratingImage ? (
                                    <><Loader2 size={18} className="spinning-icon" /><span>Generating Image...</span></>
                                ) : (
                                    <><Wand2 size={18} /><span>Generate Image for Content</span></>
                                )}
                            </motion.button>
                        </div>
                    )}

                    <div className="author-row" contentEditable={false}>
                        <div className="author-avatar avatar-icon" style={{ width: 36, height: 36 }}><User size={18} color="#fff" /></div>
                        <div className="author-info">
                            <div className="author-name"><strong>By {user ? user.username : 'Account Metadata'}</strong></div>
                            <div className="author-date">{new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} • 4 min read</div>
                        </div>
                    </div>

                    <div className="doc-body">
                        <div className="doc-paragraph with-annotation">
                            <div className="annotation" contentEditable={false}>THE HOOK</div>
                            <p className="drop-cap">
                                <span className="first-letter">{firstLetter}</span>{restOfHook}
                            </p>
                        </div>

                        <div className="doc-paragraph with-annotation" style={{ marginTop: '40px' }}>
                            <div className="annotation" contentEditable={false}>THE THESIS</div>
                            <p>
                                {thesisText}
                            </p>
                            <div className="skeleton-line" contentEditable={false} style={{ width: '60px', marginTop: '40px' }}></div>
                        </div>
                    </div>
                </div>

                {generatedDiagram && (
                    <div className="document-preview-card" style={{ marginTop: '24px' }}>
                        <h4 style={{ marginBottom: '16px', fontSize: '14px', color: 'var(--text-dark)', fontWeight: '600' }}>AI Visual Graph Mapping</h4>
                        <img src={generatedDiagram} alt="Napkin AI Graph" style={{ maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto' }} />
                    </div>
                )}

                <AIEditToolbar onEdit={handleAIEdit} isLoading={isAIEditing} />


            </div>

            <div className="email-config-sidebar">
                <div className="sidebar-card">
                    <div className="card-header">
                        <SlidersHorizontal size={18} color="var(--accent-green)" />
                        <h4 style={{ margin: 0 }}>Generation Parameters</h4>
                    </div>

                    <div style={{ padding: '0 16px 24px' }}>
                        <h5 style={{ color: 'var(--text-light)', fontSize: '10px', letterSpacing: '1px', marginBottom: '16px' }}>SEO ANALYSIS</h5>
                        <SEOScoreCard seo={seo} />
                    </div>


                    <div className="param-section">
                        <span className="param-label">Focus Keywords</span>
                        <div className="keywords-list">
                            {(seo && seo.keywords) ? seo.keywords.map((k, i) => (
                                <span key={i} className="keyword-tag">{k}</span>
                            )) : (
                                <>
                                    <span className="keyword-tag">Digital Anthropology</span>
                                    <span className="keyword-tag">User Psychology</span>
                                    <span className="keyword-tag">Interface Design</span>
                                </>
                            )}
                            <button className="add-keyword-btn"><Plus size={12} /> Add</button>
                        </div>
                    </div>

                </div>

            </div>
        </div>
    );
}

// ----------------------------------------------------------------------
// Editor Page
// ----------------------------------------------------------------------
function EditorPage({ selectedTemplate, generatedContent, setGeneratedContent, seo, brandTone, topic, generatedImage, setGeneratedImage, imagePrompt, setGeneratedImagePrompt, isAIEditing, setIsAIEditing }) {
    const wordCount = generatedContent ? generatedContent.trim().split(/\s+/).filter(w => w.length > 0).length : 0;
    const readTime = Math.max(1, Math.ceil(wordCount / 200));
    const charCount = generatedContent ? generatedContent.length : 0;
    const [isGeneratingImage, setIsGeneratingImage] = useState(false);
    const [editablePrompt, setEditablePrompt] = useState(imagePrompt || '');

    const handleGenerateImage = async (customPrompt) => {
        setIsGeneratingImage(true);
        try {
            const body = { topic: topic || 'creative content', template: selectedTemplate };
            if (typeof customPrompt === 'string' && customPrompt.trim()) body.custom_prompt = customPrompt;
            const res = await fetch(`${API_BASE}/api/generate_image`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            if (res.ok) {
                const data = await res.json();
                setGeneratedImage(data.image_url);
                setGeneratedImagePrompt(data.image_prompt);
                setEditablePrompt(data.image_prompt || '');
            }
        } catch (e) { console.error(e); }
        setIsGeneratingImage(false);
    };

    const handleAIEdit = async (instruction) => {
        if (!generatedContent) return;
        setIsAIEditing(true);
        try {
            const res = await fetch(`${API_BASE}/api/edit`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: generatedContent,
                    instruction: instruction,
                    tone: brandTone
                })
            });
            if (res.ok) {
                const data = await res.json();
                setGeneratedContent(data.revised_text);
            }
        } catch (err) {
            console.error('AI Edit Error:', err);
        } finally {
            setIsAIEditing(false);
        }
    };

    const toneSegments = [
        { label: 'Persuasive', color: '#e74c3c', width: '30%' },
        { label: 'Urgent', color: '#e67e22', width: '25%' },
        { label: 'Direct', color: '#f39c12', width: '22%' },
        { label: 'Engaging', color: '#27ae60', width: '23%' },
    ];

    return (
        <div className="editor-layout">
            <ManuscriptEditor 
                selectedTemplate={selectedTemplate} 
                generatedContent={generatedContent} 
                setGeneratedContent={setGeneratedContent} 
                topic={topic}
                onRefine={() => handleAIEdit("Refine this content for maximum impact and clarity.")}
                isAIEditing={isAIEditing}
            />

            {/* Right Sidebar */}
            <motion.div
                className="editor-panel"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                style={{ display: 'flex', flexDirection: 'column', gap: '24px', padding: '24px', overflowY: 'auto' }}
            >
                <div>
                    <span className="panel-title" style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '1px', color: 'var(--text-light)' }}>{selectedTemplate === 'ad_copy' ? 'AD COPY INSIGHTS' : 'CONTENT INSIGHTS'}</span>
                </div>

                {/* Generated Image Section */}
                <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px' }}>
                        <Wand2 size={13} color="var(--accent-green)" />
                        <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: 'var(--text-light)', textTransform: 'uppercase' }}>Visual Content</span>
                    </div>
                    
                    {generatedImage ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <img 
                                src={generatedImage} 
                                alt="AI Generated" 
                                style={{ width: '100%', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} 
                            />
                            <textarea
                                value={editablePrompt}
                                onChange={(e) => setEditablePrompt(e.target.value)}
                                placeholder="Edit image prompt..."
                                style={{ width: '100%', padding: '8px', fontSize: '11px', borderRadius: '6px', border: '1px solid var(--border-color)', background: '#fafafa', resize: 'vertical' }}
                                rows={2}
                            />
                            <button 
                                onClick={() => handleGenerateImage(editablePrompt)}
                                disabled={isGeneratingImage}
                                style={{ padding: '8px', borderRadius: '6px', background: 'var(--accent-gradient)', color: '#fff', border: 'none', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                            >
                                {isGeneratingImage ? <Loader2 size={12} className="spinning-icon" /> : <RefreshCw size={12} />}
                                {isGeneratingImage ? 'Generating...' : 'Regenerate Image'}
                            </button>
                        </div>
                    ) : (
                        <button 
                            onClick={() => handleGenerateImage()}
                            disabled={isGeneratingImage}
                            style={{ width: '100%', padding: '20px 10px', borderRadius: '10px', border: '2px dashed var(--border-color)', background: 'transparent', color: 'var(--text-light)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}
                        >
                            {isGeneratingImage ? <Loader2 size={24} className="spinning-icon" /> : <Plus size={24} />}
                            <span style={{ fontSize: '12px', fontWeight: 600 }}>{isGeneratingImage ? 'Generating Visual...' : 'Generate AI Image'}</span>
                        </button>
                    )}
                </div>

                {/* SEO Content Analysis */}
                <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px' }}>
                        <TrendingUp size={13} color="var(--accent-green)" />
                        <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: 'var(--text-light)', textTransform: 'uppercase' }}>SEO Content Analysis</span>
                    </div>
                    <SEOScoreCard seo={seo} />
                </div>

                {/* Content Stats */}
                <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px' }}>
                        <BarChart3 size={13} color="var(--accent-green)" />
                        <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: 'var(--text-light)', textTransform: 'uppercase' }}>Content Stats</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div style={{ textAlign: 'center', padding: '12px 8px', background: '#f8f8f6', borderRadius: '8px' }}>
                            <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-dark)' }}>{wordCount}</div>
                            <div style={{ fontSize: '10px', color: 'var(--text-light)', fontWeight: 600, letterSpacing: '0.5px', marginTop: '2px' }}>WORDS</div>
                        </div>
                        <div style={{ textAlign: 'center', padding: '12px 8px', background: '#f8f8f6', borderRadius: '8px' }}>
                            <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-dark)' }}>{readTime}m</div>
                            <div style={{ fontSize: '10px', color: 'var(--text-light)', fontWeight: 600, letterSpacing: '0.5px', marginTop: '2px' }}>READ TIME</div>
                        </div>
                        <div style={{ textAlign: 'center', padding: '12px 8px', background: '#f8f8f6', borderRadius: '8px' }}>
                            <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-dark)' }}>{charCount}</div>
                            <div style={{ fontSize: '10px', color: 'var(--text-light)', fontWeight: 600, letterSpacing: '0.5px', marginTop: '2px' }}>CHARS</div>
                        </div>
                        <div style={{ textAlign: 'center', padding: '12px 8px', background: '#f8f8f6', borderRadius: '8px' }}>
                            <div style={{ fontSize: '20px', fontWeight: 700, color: wordCount > 50 ? 'var(--accent-green)' : '#e74c3c' }}>{wordCount > 50 ? 'A+' : 'B'}</div>
                            <div style={{ fontSize: '10px', color: 'var(--text-light)', fontWeight: 600, letterSpacing: '0.5px', marginTop: '2px' }}>GRADE</div>
                        </div>
                    </div>
                </div>

                {/* Tone Analysis */}
                <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: 'var(--text-light)', textTransform: 'uppercase' }}>Tone Analysis</span>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#e74c3c' }}>{brandTone || 'Persuasive'}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '4px', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                        {toneSegments.map((seg, i) => (<div key={i} style={{ width: seg.width, background: seg.color, borderRadius: '3px', opacity: 0.7 + (i * 0.1) }} />))}
                    </div>
                </div>

                {/* Topic */}
                {topic && (
                    <div style={{ background: 'var(--bg-main)', padding: '16px', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                            <Lightbulb size={13} color="var(--accent-green)" />
                            <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: 'var(--text-light)', textTransform: 'uppercase' }}>Topic</span>
                        </div>
                        <p style={{ fontSize: '13px', color: 'var(--text-dark)', margin: 0, lineHeight: '1.5' }}>{topic}</p>
                    </div>
                )}
            </motion.div>
        </div>
    );
}

function ManuscriptEditor({ selectedTemplate, generatedContent, setGeneratedContent, topic, onRefine, isAIEditing }) {
    const fallbackText = selectedTemplate === 'linkedin'
        ? "[Insert a provocative observation about your industry here...]"
        : `The transition of seasons brings more than just a change in temperature...`;

    const initialText = generatedContent || fallbackText;
    
    const titlePrefix = topic 
        ? (selectedTemplate === 'ad_copy' ? `Ad Campaign: ${topic.split(' ').slice(0, 5).join(' ')}...` : `Topic: ${topic}`)
        : (selectedTemplate === 'linkedin' ? 'The Art of Intellectual Capital: Why Strategy Outlasts Tactics' : '');

    const [title, setTitle] = useState(titlePrefix);

    React.useEffect(() => {
        if (topic) {
            setTitle(selectedTemplate === 'ad_copy' ? `Ad Campaign: ${topic.split(' ').slice(0, 5).join(' ')}...` : `Topic: ${topic}`);
        }
    }, [topic, selectedTemplate]);

    const handleTextChange = (e) => {
        setGeneratedContent(e.target.value);
    };

    const wordCount = generatedContent ? generatedContent.trim().split(/\s+/).filter(word => word.length > 0).length : 0;

    return (
        <motion.div
            className="editor-panel content-panel"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
        >
            <div className="panel-header">
                <span className="panel-title">MANUSCRIPT EDITOR</span>
                <div className="panel-toolbar">
                    <button className="toolbar-btn"><Bold size={16} /></button>
                    <button className="toolbar-btn"><Italic size={16} /></button>
                    <button className="toolbar-btn"><List size={16} /></button>
                    <button className="toolbar-btn"><History size={16} /></button>
                </div>
            </div>
            <div className="editor-body">
                <input
                    type="text"
                    className="editor-title-input"
                    placeholder="Title of your piece..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                />
                <textarea
                    className="editor-textarea"
                    placeholder="Start writing..."
                    value={generatedContent}
                    onChange={handleTextChange}
                />
            </div>
            <div className="editor-footer">
                <span className="word-count">Word Count: {wordCount}</span>
                <button 
                    className="refine-btn" 
                    onClick={onRefine}
                    disabled={isAIEditing}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                    {isAIEditing ? <Loader2 size={14} className="spinning-icon" /> : <Sparkles size={14} />}
                    {isAIEditing ? 'REFINING...' : 'REFINE WITH AI'}
                </button>
            </div>
        </motion.div>
    );
}

function VisualGeneration() {
    const [videoUrl, setVideoUrl] = React.useState(null);
    const [isGenerating, setIsGenerating] = React.useState(false);
    const [promptText, setPromptText] = React.useState("A futuristic neon city at night");
    const [errorMsg, setErrorMsg] = React.useState("");

    const handleGenerateHunyuanVideo = async () => {
        if (!promptText.trim()) return;
        setIsGenerating(true);
        setVideoUrl(null);
        setErrorMsg("");
        try {
            const res = await fetch(`${API_BASE}/api/generate_hunyuan`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ topic: promptText })
            });
            const data = await res.json();
            if (res.ok) {
                setVideoUrl(data.video_url);
            } else {
                setErrorMsg(data.detail || "Video generation failed");
            }
        } catch (e) {
            setErrorMsg(e.message);
        }
        setIsGenerating(false);
    };

    return (
        <motion.div
            className="editor-panel visual-panel"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
        >
            <div className="panel-header">
                <span className="panel-title">HUNYUAN VIDEO GENERATION</span>
                <div className="panel-toolbar">
                    <button className="toolbar-btn"><Grid size={16} /></button>
                    <button className="toolbar-btn"><Settings size={16} /></button>
                </div>
            </div>

            <div className="visual-body">
                <div className="images-grid">
                    <div className="image-large" style={{ overflow: 'hidden' }}>
                        {videoUrl ? (
                            <video src={videoUrl} autoPlay loop muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                            <img src="https://images.unsplash.com/photo-1550275994-cdc89cd1948f?auto=format&fit=crop&q=80&w=800" alt="Generated Visual Large" />
                        )}
                        <div className="prompt-overlay">
                            Prompt: {promptText || "Hyper-realistic minimalist architectural detail, concrete texture meets lush forest greenery, Kinfolk aesthetic, soft overcast light."}
                        </div>
                    </div>
                    <div className="image-row">
                        <div className="image-square">
                            <img src="https://images.unsplash.com/photo-1557672172-298e090bd0f1?auto=format&fit=crop&q=80&w=400" alt="Generated Visual 1" />
                        </div>
                        <div className="image-square">
                            <img src="https://images.unsplash.com/photo-1518112390430-f4ab02e9c2c8?auto=format&fit=crop&q=80&w=400" alt="Generated Visual 2" />
                        </div>
                    </div>
                </div>

                <div className="generation-controls">
                    {errorMsg && <p style={{ color: '#ef4444', fontSize: '0.875rem', marginBottom: '8px' }}>{errorMsg}</p>}
                    <input
                        type="text"
                        className="prompt-input"
                        placeholder="Describe the cinematic video you wish to manifest..."
                        value={promptText}
                        onChange={(e) => setPromptText(e.target.value)}
                    />
                    <div className="actions-row">
                        <button className="generate-btn" onClick={handleGenerateHunyuanVideo} disabled={isGenerating}>
                            <Wand2 size={16} /> {isGenerating ? "Manifesting Hunyuan Video..." : "Generate Hunyuan Video"}
                        </button>
                        <button className="settings-btn">
                            <SlidersHorizontal size={16} />
                        </button>
                    </div>
                </div>

                <div style={{ marginTop: 'auto', paddingTop: '32px' }}>
                    <QuoteWidget text='"Details are not the details. They make the design."' author='CHARLES EAMES' />
                </div>
            </div>
        </motion.div>
    );
}

// ----------------------------------------------------------------------
// Shared Components
// ----------------------------------------------------------------------
function QuoteWidget({ text = `"Style is a way to say who you are without having to speak."`, author = "RACHEL ZOE" }) {
    return (
        <motion.div
            className="quote-widget"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
        >
            <div className="quote-content">
                <p className="quote-text">{text}</p>
                <p className="quote-author">— {author}</p>
            </div>
        </motion.div>
    );
}

// ----------------------------------------------------------------------
// SEO Score Card Component
// ----------------------------------------------------------------------
function SEOScoreCard({ seo, isGenerating }) {
    if (isGenerating || !seo) {
        return (
            <div className="seo-card placeholder-state" style={{ height: '110px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', textAlign: 'center' }}>
                <div className="pulse-anim" style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#f5f5f5', border: '3px solid #eee' }}></div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '10px', fontWeight: '700', color: 'var(--text-light)', letterSpacing: '0.5px' }}>CALCULATING SEO</span>
                    <div style={{ width: '100px', height: '4px', background: '#eee', borderRadius: '2px', overflow: 'hidden' }}>
                        <motion.div
                            style={{ height: '100%', background: 'var(--accent-green)', width: '100%' }}
                            animate={{ x: ['-100%', '100%'] }}
                            transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                        />
                    </div>
                </div>
            </div>
        );
    }

    const scoreVal = seo.score || 0;
    const tipsArr = seo.tips || [];
    const kwArr = seo.keywords || [];

    return (
        <motion.div
            className="seo-card"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
        >
            <div className="seo-header">
                <div className="seo-score-gauge">
                    <svg viewBox="0 0 36 36" className="circular-chart">
                        <path className="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <path className="circle" strokeDasharray={`${scoreVal}, 100`} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                        <text x="18" y="20.35" className="percentage">{scoreVal}</text>
                    </svg>
                </div>
                <div className="seo-title">
                    <h4>SEO Performance</h4>
                    <span style={{ color: scoreVal > 80 ? 'var(--accent-green)' : 'var(--accent-orange)' }}>
                        {scoreVal > 80 ? 'EXCELLENT' : 'OPTIMIZATION NEEDED'}
                    </span>
                </div>
            </div>

            <div className="seo-keywords" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', margin: '16px 0' }}>
                {kwArr.map((k, i) => (
                    <span key={i} className="keyword-tag" style={{ fontSize: '10px', padding: '4px 10px', background: '#f0f2f7', borderRadius: '20px', fontWeight: '600' }}>{k}</span>
                ))}
            </div>

            <div className="seo-tips" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {tipsArr.map((tip, i) => (
                    <div key={i} className="seo-tip" style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '11px', color: 'var(--text-muted)', lineHeight: '1.4' }}>
                        <Zap size={10} color="var(--accent-orange)" style={{ marginTop: '2px' }} />
                        <span>{tip}</span>
                    </div>
                ))}
            </div>
        </motion.div>
    );
}

function FAB() {
    return (
        <motion.button
            className="fab-btn"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.8 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
        >
        </motion.button>
    );
}

// ----------------------------------------------------------------------
// AI Edit Toolbar Component
// ----------------------------------------------------------------------
function AIEditToolbar({ onEdit, isLoading = false }) {
    const tones = [
        { label: '✨ Rewrite', instruction: 'Rewrite this for better flow and impact.' },
        { label: '📏 Shorter', instruction: 'Make this concise and punchy.' },
        { label: '📈 Professional', instruction: 'Rewrite this in a more formal, executive tone.' },
        { label: '🎭 Humorous', instruction: 'Add some wit and lighthearted humor to this.' },
    ];

    return (
        <motion.div
            className="ai-edit-toolbar"
            initial={{ opacity: 0, scale: 0.9, y: 10, x: '-50%' }}
            animate={{ opacity: 1, scale: 1, y: 0, x: '-50%' }}
            style={{
                position: 'fixed',
                bottom: '30px',
                left: '50%',
                background: 'var(--text-dark)',
                padding: '8px 16px',
                borderRadius: '50px',
                display: 'flex',
                gap: '12px',
                boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
                zIndex: 9000,
                opacity: isLoading ? 0.7 : 1,
                pointerEvents: isLoading ? 'none' : 'auto'
            }}
        >
            <span style={{ color: '#fff', fontSize: '11px', fontWeight: '700', borderRight: '1px solid rgba(255,255,255,0.2)', paddingRight: '12px', display: 'flex', alignItems: 'center' }}>
                {isLoading ? (
                    <><Loader2 size={14} style={{ marginRight: '6px', animation: 'spin 1s linear infinite' }} /> EDITING...</>
                ) : (
                    <><Sparkles size={14} style={{ marginRight: '6px' }} /> AI EDIT</>
                )}
            </span>
            {tones.map((t, idx) => (
                <button
                    key={idx}
                    onClick={() => !isLoading && onEdit(t.instruction)}
                    disabled={isLoading}
                    style={{
                        background: 'none',
                        border: 'none',
                        color: isLoading ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.8)',
                        fontSize: '12px',
                        fontWeight: '500',
                        cursor: isLoading ? 'not-allowed' : 'pointer',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        transition: 'all 0.2s'
                    }}
                    onMouseOver={(e) => !isLoading && (e.target.style.color = '#fff')}
                    onMouseOut={(e) => !isLoading && (e.target.style.color = 'rgba(255,255,255,0.8)')}
                >
                    {t.label}
                </button>
            ))}
        </motion.div>
    );
}
function CustomEmailPage({ onNavigate, onBack, generatedContent, topic, generatedImage, imagePrompt, seo, brandTone, isAIEditing, setIsAIEditing }) {
    const [currentContent, setCurrentContent] = useState(generatedContent);
    const editorRef = useRef(null);
    const [localImage, setLocalImage] = useState(null);
    const [localImagePrompt, setLocalImagePrompt] = useState('');
    const [editablePrompt, setEditablePrompt] = useState('');
    const [isGeneratingImage, setIsGeneratingImage] = useState(false);

    const handleGenerateImage = async (customPrompt) => {
        setIsGeneratingImage(true);
        try {
            const body = { topic: topic || 'creative content', template: 'brand' };
            if (typeof customPrompt === 'string' && customPrompt.trim()) body.custom_prompt = customPrompt;
            const res = await fetch(`${API_BASE}/api/generate_image`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            if (res.ok) {
                const data = await res.json();
                setLocalImage(data.image_url);
                setLocalImagePrompt(data.image_prompt);
                setEditablePrompt(data.image_prompt || '');
            }
        } catch (e) { console.error(e); }
        setIsGeneratingImage(false);
    };

    const handleRegenerateImage = () => {
        if (editablePrompt.trim()) {
            handleGenerateImage(editablePrompt.trim());
        }
    };

    const handleAIEdit = async (instruction) => {
        const selection = window.getSelection();
        const selectedText = selection.toString();

        if (!selectedText) {
            alert("Please select some text to edit first!");
            return;
        }

        setIsAIEditing(true);

        try {
            const res = await fetch(`${API_BASE}/api/edit`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: selectedText,
                    instruction: instruction,
                    tone: brandTone
                })
            });

            if (res.ok) {
                const data = await res.json();
                const updatedText = data.revised_text;
                const range = selection.getRangeAt(0);
                range.deleteContents();
                range.insertNode(document.createTextNode(updatedText));
                if (editorRef.current) setCurrentContent(editorRef.current.innerText);
            } else {
                const error = await res.json();
                alert(`AI editing failed: ${error.detail || 'Unknown error'}`);
            }
        } catch (err) {
            console.error('AI Edit Error:', err);
            alert(`AI editing failed: ${err.message || 'Network error'}`);
        } finally {
            setIsAIEditing(false);
        }
    };

    const [activeTab, setActiveTab] = useState('draft');
    const [emailPurpose, setEmailPurpose] = useState('editorial_followup');
    const [ctaText, setCtaText] = useState('Schedule a brief 15-minute consultation to discuss our editorial strategy...');
    const [copied, setCopied] = useState(false);
    const [subjectIdx, setSubjectIdx] = useState(0);
    const [spamScore, setSpamScore] = useState(null);
    const [isAnalyzingSpam, setIsAnalyzingSpam] = useState(false);

    const checkSpam = () => {
        setIsAnalyzingSpam(true);
        setTimeout(() => {
            const words = currentContent ? currentContent.toLowerCase() : '';
            let score = Math.floor(Math.random() * 6); // Add 0-5 natural variance
            const triggerWords = ['free', 'buy', 'win', 'cash', 'money', 'urgent', 'guarantee', 'offer'];
            triggerWords.forEach(word => {
                if (words.includes(word)) score += 8;
            });
            setSpamScore(Math.min(score, 100));
            setIsAnalyzingSpam(false);
        }, 1800);
    };


    const handleCopy = () => {
        navigator.clipboard.writeText(currentContent).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    // Parse AI-generated email: first non-empty line = subject, rest = body
    const parseEmailContent = (content) => {
        if (!content) return { subject: '', body: [] };
        const lines = content.split('\n');
        let subjectLine = '';
        let bodyStartIdx = 0;

        // Find the first non-empty line as the subject
        for (let i = 0; i < lines.length; i++) {
            const trimmed = lines[i].trim();
            if (trimmed) {
                // Strip "Subject:" prefix if AI added it
                subjectLine = trimmed.replace(/^Subject:\s*/i, '');
                bodyStartIdx = i + 1;
                break;
            }
        }

        // Skip blank lines between subject and body
        while (bodyStartIdx < lines.length && !lines[bodyStartIdx].trim()) {
            bodyStartIdx++;
        }

        const bodyLines = lines.slice(bodyStartIdx).filter(l => l.trim());
        return { subject: subjectLine, body: bodyLines };
    };

    const parsed = parseEmailContent(currentContent);
    const subject = parsed.subject || `Elevating our strategy around ${topic || 'New Horizons'}`;
    const bodySegments = parsed.body.length > 0 ? parsed.body : ['Hi there,', 'I wanted to reach out regarding our upcoming projects.', 'Best,', 'Your Team'];

    const subjectVariations = [
        subject,
        `Quick question regarding ${topic || 'our strategy'}`,
        `${topic ? topic.charAt(0).toUpperCase() + topic.slice(1) : 'Partnership'}: Exclusive details inside`,
        `Are you ready for the next level of ${topic || 'growth'}?`,
        `A brief follow up on ${topic || 'our discussion'}`
    ];

    const toneSegments = [
        { label: 'Professional', color: 'var(--accent-green)', width: '28%' },
        { label: 'Confident', color: '#2ecc71', width: '24%' },
        { label: 'Warm', color: '#27ae60', width: '22%' },
        { label: 'Persuasive', color: '#1a7a3a', width: '26%' },
    ];

    return (
        <div className="animate-fade-in delay-1" style={{ display: 'flex', width: '100%', minHeight: 'calc(100vh - 80px)', background: '#f8f8f6' }}>

            {/* Center Email Composer */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 32px', borderBottom: '1px solid var(--border-light)', background: '#fff' }}>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-dark)', letterSpacing: '0.3px' }}>Email Composer</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <button onClick={handleCopy} style={{ padding: '8px 14px', borderRadius: '6px', border: '1px solid var(--border-light)', background: copied ? '#eafbee' : '#fff', cursor: 'pointer', fontSize: '12px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', color: copied ? 'var(--accent-green)' : 'var(--text-dark)' }}>
                            {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied!' : 'Copy'}
                        </button>
                        <button style={{ padding: '8px 14px', borderRadius: '6px', border: '1px solid var(--border-light)', background: '#fff', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: 'var(--text-dark)' }}>Discard</button>
                    </div>
                </div>
                <div style={{ padding: '24px 32px 0' }}>
                    <h2 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-dark)', fontFamily: 'var(--font-serif)', margin: 0 }}>
                        {topic ? `${topic.charAt(0).toUpperCase()}${topic.slice(1)}` : 'Executive Partnership Intro'}
                    </h2>
                </div>
                <div style={{ padding: '24px 32px', flex: 1 }}>
                    <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid var(--border-light)', padding: '32px', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '24px' }}>
                            <div style={{ display: 'flex', borderBottom: '1px solid var(--border-light)', padding: '12px 0', alignItems: 'center' }}>
                                <span style={{ color: 'var(--accent-green)', width: '70px', fontWeight: 700, fontSize: '12px', letterSpacing: '0.5px' }}>TO</span>
                                <input style={{ flex: 1, border: 'none', outline: 'none', fontSize: '14px', color: 'var(--text-dark)', background: 'transparent' }} defaultValue="recipients@example.com" />
                            </div>
                            <div style={{ display: 'flex', borderBottom: '1px solid var(--border-light)', padding: '12px 0', alignItems: 'center' }}>
                                <span style={{ color: 'var(--accent-green)', width: '70px', fontWeight: 700, fontSize: '12px', letterSpacing: '0.5px' }}>FROM</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                                    <Users size={14} color="var(--text-muted)" />
                                    <input style={{ flex: 1, border: 'none', outline: 'none', fontSize: '14px', color: 'var(--text-dark)', background: 'transparent' }} defaultValue="AI Creative Studio <sender@example.com>" />
                                </div>
                            </div>
                            <div style={{ display: 'flex', padding: '12px 0', alignItems: 'center' }}>
                                <span style={{ color: 'var(--accent-green)', width: '70px', fontWeight: 700, fontSize: '12px', letterSpacing: '0.5px' }}>SUBJECT</span>
                                <input key={`subj-${subjectIdx}`} style={{ flex: 1, border: 'none', outline: 'none', fontSize: '14px', color: 'var(--text-dark)', fontWeight: '500', background: 'transparent' }} defaultValue={subjectVariations[subjectIdx % subjectVariations.length]} />
                                <button title="Generate A/B Variant" onClick={() => setSubjectIdx(i => i + 1)} style={{ marginLeft: '12px', padding: '6px 12px', borderRadius: '40px', border: '1px solid var(--border-color)', background: '#fafafa', fontSize: '11px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-dark)', transition: 'all 0.2s' }}>
                                    <RefreshCw size={12} color="var(--accent-green)" /> A/B Iterate
                                </button>
                            </div>
                        </div>
                        <div ref={editorRef} contentEditable={true} suppressContentEditableWarning={true} style={{ minHeight: '250px', fontSize: '15px', lineHeight: '1.9', color: 'var(--text-dark)', outline: 'none' }} onBlur={() => { if (editorRef.current) setCurrentContent(editorRef.current.innerText); }}>
                            {bodySegments.map((line, i) => (<p key={i} style={{ minHeight: '1.4em', margin: '0.8em 0' }}>{line}</p>))}
                        </div>
                    </div>
                </div>
                <AIEditToolbar onEdit={handleAIEdit} isLoading={isAIEditing} />
            </div>

            {/* Right Context Settings */}
            <div style={{ width: '280px', flexShrink: 0, background: '#fff', borderLeft: '1px solid var(--border-light)', padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: '24px', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 700, letterSpacing: '0.5px', color: 'var(--text-dark)' }}>CONTEXT SETTINGS</h4>
                    <SlidersHorizontal size={16} color="var(--accent-green)" />
                </div>
                <div style={{ padding: '18px 16px', borderRadius: '12px', background: '#fff', border: '1px solid var(--border-light)', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Target size={14} color="var(--accent-orange)" />
                            <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px', color: 'var(--text-dark)', textTransform: 'uppercase' }}>Spam Score Analyzer</span>
                        </div>
                    </div>
                    {isAnalyzingSpam ? (
                        <div style={{ textAlign: 'center', padding: '16px 0' }}>
                            <Loader2 size={24} color="var(--accent-orange)" className="animate-spin" style={{ margin: '0 auto 12px' }} />
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Scanning for trigger words...</div>
                        </div>
                    ) : spamScore !== null ? (
                        <div style={{ textAlign: 'center', padding: '8px 0' }}>
                            <div style={{ fontSize: '36px', fontWeight: 800, color: spamScore < 10 ? 'var(--accent-green)' : spamScore < 25 ? 'var(--accent-orange)' : '#e74c3c', lineHeight: 1 }}>
                                {spamScore}<span style={{ fontSize: '20px', opacity: 0.8 }}>%</span>
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-dark)', fontWeight: 600, marginTop: '8px' }}>
                                {spamScore < 10 ? 'Safe & Deliverable!' : spamScore < 25 ? 'Slightly Risky words found' : 'High Spam Probability!'}
                            </div>
                            <button onClick={checkSpam} style={{ marginTop: '16px', width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid var(--border-color)', background: '#fafafa', fontSize: '11px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s', color: 'var(--text-dark)' }}>
                                Re-scan Email Body
                            </button>
                        </div>
                    ) : (
                        <div style={{ textAlign: 'center' }}>
                            <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '0 0 16px 0', lineHeight: 1.5 }}>Scan your email body for highly flagged spam words before sending.</p>
                            <button onClick={checkSpam} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--accent-orange)', background: '#fffaf5', color: 'var(--accent-orange)', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', transition: 'all 0.2s' }}>
                                <Search size={14} /> Run Spam Check
                            </button>
                        </div>
                    )}
                </div>



            </div>
        </div>
    );
}
// ----------------------------------------------------------------------
// Video Preview Page
// ----------------------------------------------------------------------
function VideoPreviewPage({ onNavigate, onBack, frames, topic, content, brandTone }) {
    const [currentFrame, setCurrentFrame] = useState(0);
    const [isPlaying, setIsPlaying] = useState(true);
    const [isFullView, setIsFullView] = useState(false);
    const timerRef = useRef(null);

    // Parse scenes from content if available
    const scenes = content.split('SCENE').filter(s => s.trim().length > 0).map(s => {
        const lines = s.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        return {
            title: lines[0]?.replace(':', '') || "Scene",
            visual: lines.find(l => l.includes('VISUAL'))?.replace('VISUAL:', '').trim() || "",
            text: lines.find(l => l.includes('TEXT'))?.replace('TEXT OVERLAY:', '').trim() || ""
        };
    });

    React.useEffect(() => {
        if (isPlaying && frames.length > 0) {
            timerRef.current = setInterval(() => {
                setCurrentFrame(prev => (prev + 1) % frames.length);
            }, 4000);
        } else {
            clearInterval(timerRef.current);
        }
        return () => clearInterval(timerRef.current);
    }, [isPlaying, frames.length]);

    if (!frames || frames.length === 0) {
        return (
            <div className="layout" style={{ justifyContent: 'center', padding: '100px' }}>
                <div style={{ textAlign: 'center' }}>
                    <Loader2 className="spinning-icon" size={48} color="var(--accent-green)" />
                    <h3 style={{ marginTop: '20px' }}>Capturing Cinematic Frames...</h3>
                </div>
            </div>
        );
    }

    const VideoPlayer = ({ isFull = false }) => (
        <div className="video-player-viewport" style={{
            position: isFull ? 'fixed' : 'relative',
            top: isFull ? '50%' : 'auto',
            left: isFull ? '50%' : 'auto',
            transform: isFull ? 'translate(-50%, -50%)' : 'none',
            width: isFull ? '90vw' : '100%',
            height: 'auto',
            maxHeight: isFull ? '90vh' : 'auto',
            aspectRatio: '16/9',
            background: '#000',
            borderRadius: '24px',
            overflow: 'hidden',
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
            zIndex: isFull ? 2001 : 1
        }}>
            <AnimatePresence mode="wait">
                <motion.div
                    key={currentFrame}
                    initial={{ opacity: 0, scale: 1.1 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 1 }}
                    style={{ width: '100%', height: '100%', position: 'relative' }}
                >
                    <img
                        src={frames[currentFrame].url}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        alt="Frame"
                    />
                    <div style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 40%, transparent 60%, rgba(0,0,0,0.4) 100%)'
                    }} />

                    <motion.div
                        className="video-text-overlay"
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.5, duration: 0.8 }}
                        style={{
                            position: 'absolute',
                            bottom: isFull ? '80px' : '60px',
                            left: '60px',
                            right: '60px',
                            textAlign: 'center'
                        }}
                    >
                        <h2 style={{
                            color: '#fff',
                            fontSize: isFull ? '64px' : '48px',
                            textTransform: 'uppercase',
                            letterSpacing: isFull ? '6px' : '4px',
                            fontWeight: isFull ? '900' : '800',
                            textShadow: isFull ? '0 4px 24px rgba(0,0,0,0.6)' : '0 4px 12px rgba(0,0,0,0.5)',
                            fontFamily: 'var(--font-sans)',
                            margin: 0
                        }}>
                            {scenes[currentFrame]?.text || "JUST DO IT"}
                        </h2>
                    </motion.div>
                </motion.div>
            </AnimatePresence>

            {/* Toggle Full Screen Button */}
            <button
                onClick={() => setIsFullView(!isFullView)}
                style={{
                    position: 'absolute',
                    top: '24px',
                    right: '24px',
                    background: 'rgba(255,255,255,0.1)',
                    backdropFilter: 'blur(10px)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    color: '#fff',
                    padding: '10px',
                    borderRadius: '50%',
                    cursor: 'pointer',
                    zIndex: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}
            >
                {isFullView ? <X size={18} /> : <Maximize size={18} />}
            </button>

            {/* Progress Bar */}
            <div style={{ position: 'absolute', bottom: '0', left: '0', right: '0', height: '6px', background: 'rgba(255,255,255,0.2)' }}>
                <motion.div
                    style={{ height: '100%', background: 'var(--accent-orange)' }}
                    animate={{ width: isPlaying ? '100%' : '0%' }}
                    transition={{ duration: 4, ease: "linear", repeat: Infinity }}
                />
            </div>

            {isFull && (
                <div style={{ position: 'absolute', bottom: '30px', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '20px', zIndex: 10 }}>
                    <button className="icon-button" style={{ color: '#fff' }} onClick={() => setCurrentFrame(prev => (prev - 1 + frames.length) % frames.length)}>
                        <ArrowLeft size={20} />
                    </button>
                    <button className="icon-button" style={{ width: '56px', height: '56px', background: '#fff', color: '#000' }} onClick={() => setIsPlaying(!isPlaying)}>
                        {isPlaying ? <History size={24} /> : <RefreshCw size={24} />}
                    </button>
                    <button className="icon-button" style={{ color: '#fff' }} onClick={() => setCurrentFrame(prev => (prev + 1) % frames.length)}>
                        <ArrowRight size={20} />
                    </button>
                </div>
            )}
        </div>
    );

    return (
        <div className="video-preview-container animate-fade-in" style={{ maxWidth: '1200px', margin: '0 auto', padding: '40px' }}>
            <AnimatePresence>
                {isFullView && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsFullView(false)}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            background: 'rgba(0,0,0,0.85)',
                            backdropFilter: 'blur(8px)',
                            zIndex: 2000,
                            cursor: 'zoom-out'
                        }}
                    />
                )}
                {isFullView && <VideoPlayer isFull={true} />}
            </AnimatePresence>

            <div className="video-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                <div>
                    <h1 style={{ fontSize: '32px', marginBottom: '8px' }}>{topic}</h1>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                        <span className="status-badge">
                            <Megaphone size={12} style={{ marginRight: '6px' }} /> {brandTone} Campaign
                        </span>
                        <span style={{ fontSize: '12px', color: 'var(--text-light)' }}>4 Cinematic Scenes Generated</span>
                    </div>
                </div>
            </div>

            <div className="video-main-layout" style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '40px' }}>
                <div className="video-player-section">
                    <VideoPlayer />

                    <div className="video-controls" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '24px', marginTop: '24px' }}>
                        <button className="icon-button" onClick={() => setCurrentFrame(prev => (prev - 1 + frames.length) % frames.length)}>
                            <ArrowLeft size={18} />
                        </button>
                        <button className="icon-button" style={{ width: '56px', height: '56px', background: 'var(--text-dark)', color: '#fff' }} onClick={() => setIsPlaying(!isPlaying)}>
                            {isPlaying ? <History size={24} style={{ transform: 'scaleX(-1)' }} /> : <RefreshCw size={24} />}
                        </button>
                        <button className="icon-button" onClick={() => setCurrentFrame(prev => (prev + 1) % frames.length)}>
                            <ArrowRight size={18} />
                        </button>
                    </div>
                </div>

                <div className="video-storyboard-aside">
                    <h3 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-light)', letterSpacing: '1px', marginBottom: '20px' }}>STORYBOARD</h3>
                    <div className="storyboard-list" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {frames.map((frame, idx) => (
                            <motion.div
                                key={idx}
                                className={`storyboard-item ${currentFrame === idx ? 'active' : ''}`}
                                onClick={() => { setCurrentFrame(idx); setIsPlaying(false); }}
                                whileHover={{ x: 4 }}
                                style={{
                                    display: 'flex',
                                    gap: '12px',
                                    padding: '12px',
                                    borderRadius: '16px',
                                    cursor: 'pointer',
                                    background: currentFrame === idx ? '#fff' : 'transparent',
                                    border: currentFrame === idx ? '1px solid var(--border-color)' : '1px solid transparent',
                                    boxShadow: currentFrame === idx ? 'var(--shadow-sm)' : 'none'
                                }}
                            >
                                <div style={{ width: '80px', height: '45px', borderRadius: '8px', overflow: 'hidden', flexShrink: 0 }}>
                                    <img src={frame.url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="Thumb" />
                                </div>
                                <div style={{ overflow: 'hidden' }}>
                                    <div style={{ fontSize: '11px', fontWeight: '700', color: currentFrame === idx ? 'var(--accent-orange)' : 'var(--text-light)' }}>SCENE {idx + 1}</div>
                                    <div style={{ fontSize: '12px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--text-dark)' }}>{scenes[idx]?.title || "Scene"}</div>
                                </div>
                            </motion.div>
                        ))}
                    </div>

                    <div style={{ marginTop: '40px', padding: '24px', background: 'var(--accent-orange)', borderRadius: '24px', color: '#fff' }}>
                        <Sparkles size={24} style={{ marginBottom: '12px' }} />
                        <h4 style={{ fontSize: '16px', marginBottom: '8px', fontWeight: '700' }}>AI Producer Tip</h4>
                        <p style={{ fontSize: '13px', lineHeight: '1.5', opacity: 0.9 }}>
                            This cinematic sequence uses high-contrast lighting to emphasize the product silhouette. Ideal for social media stories!
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

// --- User Details Panel --- //
function UserDetailsPanel({ isOpen, onClose, user, setUser }) {
    React.useEffect(() => {
        if (!isOpen) return;
        const token = localStorage.getItem('token');
        if (!token) return;
        fetch(`${API_BASE}/api/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(res => res.ok ? res.json() : null)
            .then(data => { if (data) setUser(data); })
            .catch(() => { });
    }, [isOpen]);

    if (!isOpen || !user) return null;

    const templateLabels = {
        linkedin: 'LinkedIn Post',
        ad_copy: 'Ad Copy',
        email: 'Blog Intro',
        brand: 'Email',
        video: 'Cinematic Ad',
    };
    const templateColors = {
        linkedin: '#0A66C2',
        ad_copy: '#e74c3c',
        email: '#f39c12',
        brand: '#9b59b6',
        video: '#e67e22',
    };


    const handleLogout = () => {
        localStorage.removeItem('token');
        setUser(null);
        onClose();
    };

    return (
        <div className="user-details-overlay" onClick={onClose}>
            <motion.div
                className="user-details-panel"
                initial={{ opacity: 0, x: 30, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 30, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Close button */}
                <button className="user-details-close" onClick={onClose}>
                    <X size={16} />
                </button>

                {/* Header */}
                <div className="user-details-header">
                    <div className="user-details-avatar-wrapper">
                        <div className="user-details-avatar avatar-icon" style={{ width: 72, height: 72 }}><User size={32} color="#fff" /></div>
                        <div className="user-details-avatar-ring"></div>
                    </div>
                    <h3 className="user-details-username">{user.username}</h3>
                    <span className="user-details-role">Creative Studio Member</span>
                </div>

                <div className="user-details-divider"></div>
                {/* Stats */}
                <div className="user-details-stats">
                    <div className="user-details-stat-item">
                        <div className="user-details-stat-icon">
                            <BarChart3 size={16} color="#0A66C2" />
                        </div>
                        <div className="user-details-stat-info">
                            <span className="user-details-stat-label">TOTAL CREATIONS</span>
                            <span className="user-details-stat-value">{user.total_generations ?? 0}</span>
                        </div>
                    </div>
                </div>

                {/* Template breakdown */}
                {user.recent_templates && user.recent_templates.length > 0 && (
                    <>
                        <div className="user-details-divider"></div>
                        <div className="user-details-templates">
                            <span className="user-details-section-title">TEMPLATE USAGE</span>
                            {user.recent_templates.map((t, i) => {
                                const label = templateLabels[t.template] || t.template;
                                const color = templateColors[t.template] || '#888';
                                const maxCount = user.recent_templates[0].count;
                                const pct = maxCount > 0 ? (t.count / maxCount) * 100 : 0;
                                return (
                                    <div key={i} className="user-details-template-row">
                                        <div className="user-details-template-label">
                                            <span style={{ color }}>{label}</span>
                                            <span className="user-details-template-count">{t.count}</span>
                                        </div>
                                        <div className="user-details-template-bar-bg">
                                            <motion.div
                                                className="user-details-template-bar"
                                                style={{ backgroundColor: color }}
                                                initial={{ width: 0 }}
                                                animate={{ width: `${pct}%` }}
                                                transition={{ duration: 0.6, delay: i * 0.1 }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}

                <div className="user-details-divider"></div>

                {/* Logout */}
                <button className="user-details-logout-btn" onClick={handleLogout}>
                    <LogOut size={16} />
                    Sign Out
                </button>
            </motion.div>
        </div>
    );
}

// --- Auth & History Modals --- //
function AuthModal({ isOpen, onClose, setUser }) {
    const [isLogin, setIsLogin] = useState(true);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            const endpoint = isLogin ? '/api/login' : '/api/register';
            const res = await fetch(`${API_BASE}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();
            if (res.ok) {
                localStorage.setItem('token', data.token);
                setUser({ username: data.username });
                onClose();
            } else {
                setError(data.detail || 'Error logging in');
            }
        } catch (err) {
            setError('Network error');
        }
    };

    return (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="modal-content" style={{ background: '#fff', padding: '30px', borderRadius: '12px', width: '350px', position: 'relative' }}>
                <button onClick={onClose} style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
                <h3 style={{ marginBottom: '20px', fontSize: '18px', fontWeight: 'bold' }}>{isLogin ? 'Welcome Back' : 'Create Account'}</h3>

                {error && <div style={{ color: 'red', fontSize: '12px', marginBottom: '10px' }}>{error}</div>}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-light)', marginBottom: '5px', display: 'block' }}>USERNAME</label>
                        <input type="text" value={username} onChange={e => setUsername(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #ccc', outline: 'none' }} required />
                    </div>
                    <div>
                        <label style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-light)', marginBottom: '5px', display: 'block' }}>PASSWORD</label>
                        <input type="password" value={password} onChange={e => setPassword(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #ccc', outline: 'none' }} required />
                    </div>
                    <button type="submit" className="primary-button" style={{ marginTop: '10px', width: '100%', padding: '12px', display: 'block', textAlign: 'center' }}>
                        {isLogin ? 'Login' : 'Sign Up'}
                    </button>
                </form>

                <div style={{ marginTop: '20px', textAlign: 'center', fontSize: '12px' }}>
                    {isLogin ? "Don't have an account? " : "Already have an account? "}
                    <span style={{ color: 'var(--accent-green)', cursor: 'pointer', fontWeight: 'bold' }} onClick={() => setIsLogin(!isLogin)}>
                        {isLogin ? 'Sign up' : 'Log in'}
                    </span>
                </div>
            </motion.div>
        </div>
    );
}

function HistoryModal({ isOpen, onClose, historyData, setHistoryData, onNavigate, setSelectedTemplate, setSelectedTemplates, setGeneratedContent, setGeneratedTopic, setGeneratedImage, setGeneratedDiagram, setGeneratedSEO, setGeneratedFrames }) {
    const [isClearingHistory, setIsClearingHistory] = useState(false);

    const templateLabelMap = {};
    TEMPLATE_CATEGORIES.forEach(cat => { templateLabelMap[cat.id] = cat.label; });
    const getTemplateLabel = (id) => templateLabelMap[id] || id;

    if (!isOpen) return null;

    const restoreGeneration = (gen) => {
        setSelectedTemplate(gen.template);
        if (setSelectedTemplates) setSelectedTemplates([gen.template]);
        setGeneratedContent(gen.content);
        setGeneratedTopic(gen.topic);
        setGeneratedImage(gen.image_url);
        if (setGeneratedDiagram) setGeneratedDiagram(gen.diagram || "");
        if (setGeneratedSEO) setGeneratedSEO(gen.seo || gen.seo_data || null);
        if (setGeneratedFrames) setGeneratedFrames(gen.frames || []);
        onClose();

        if (gen.template === 'linkedin') onNavigate('template_config');
        else if (gen.template === 'email') onNavigate('email_preview');
        else if (gen.template === 'brand') onNavigate('email_page');
        else if (gen.template === 'video') onNavigate('video_preview');
        else onNavigate('editor');
    };

    const deleteGeneration = async (genId, e) => {
        e.stopPropagation();
        if (isClearingHistory) return;
        const token = localStorage.getItem('token');
        if (!token) return;

        try {
            const res = await fetch(`${API_BASE}/api/history/${genId}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                setHistoryData(prev => prev.filter(g => g.id !== genId));
            }
        } catch (err) {
            console.error("Failed to delete generation", err);
        }
    };

    const deleteAllGenerations = async () => {
        if (isClearingHistory || historyData.length === 0) return;
        const token = localStorage.getItem('token');
        if (!token) return;

        const confirmed = window.confirm(`Delete all ${historyData.length} history item(s)? This cannot be undone.`);
        if (!confirmed) return;

        setIsClearingHistory(true);
        try {
            const res = await fetch(`${API_BASE}/api/history`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                setHistoryData([]);
            }
        } catch (err) {
            console.error("Failed to delete all history", err);
        } finally {
            setIsClearingHistory(false);
        }
    };

    return (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="modal-content" style={{ background: '#fff', padding: '30px', borderRadius: '12px', width: '600px', maxHeight: '80vh', overflowY: 'auto', position: 'relative' }}>
                <button onClick={onClose} style={{ position: 'absolute', top: '15px', right: '15px', background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
                <div style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', paddingRight: '28px' }}>
                    <h3 style={{ fontSize: '18px', fontWeight: 'bold' }}>Your Generation History</h3>
                    {historyData.length > 0 && (
                        <button
                            onClick={deleteAllGenerations}
                            disabled={isClearingHistory}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '8px 10px',
                                borderRadius: '8px',
                                border: '1px solid #f4c7c3',
                                background: isClearingHistory ? '#fdf2f2' : '#fff5f5',
                                color: '#c0392b',
                                fontSize: '12px',
                                fontWeight: '600',
                                cursor: isClearingHistory ? 'not-allowed' : 'pointer',
                                opacity: isClearingHistory ? 0.7 : 1
                            }}
                            title="Delete all history"
                        >
                            <Trash2 size={14} />
                            <span>{isClearingHistory ? 'Deleting...' : 'Delete All'}</span>
                        </button>
                    )}
                </div>

                {historyData.length === 0 ? (
                    <p style={{ color: 'var(--text-light)', fontSize: '14px' }}>No generations found.</p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        {(() => {
                            const groups = {};
                            historyData.forEach(gen => {
                                const blockId = gen.batch_id || `single_${gen.id}`;
                                if (!groups[blockId]) {
                                    groups[blockId] = {
                                        id: blockId,
                                        isBatch: !!gen.batch_id,
                                        time: gen.created_at,
                                        items: []
                                    };
                                }
                                groups[blockId].items.push(gen);
                            });
                            const result = Object.values(groups).sort((a, b) => new Date(b.time) - new Date(a.time));
                            result.forEach(g => {
                                if (g.isBatch) {
                                    const uniqueTopics = Array.from(new Set(g.items.map(i => i.topic)));
                                    g.targetTopic = uniqueTopics.length > 1 ? `Multi-Topic Batch: ${uniqueTopics.join(', ')}` : `Multi-Template: ${uniqueTopics[0]}`;
                                    g.templateDesc = g.items.map(i => getTemplateLabel(i.template)).join(', ');
                                } else {
                                    g.targetTopic = g.items[0].topic;
                                    g.templateDesc = getTemplateLabel(g.items[0].template);
                                }
                            });
                            return result.map(group => (
                                <div key={group.id} style={{ padding: '15px', border: '1px solid #eaeaea', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: group.isBatch ? 'default' : 'pointer' }} onClick={() => !group.isBatch && restoreGeneration(group.items[0])} title={group.isBatch ? '' : 'Click to view'}>
                                        <div style={{ overflow: 'hidden', textAlign: 'left' }}>
                                            <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '5px' }}>{group.targetTopic}</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-light)', display: 'flex', gap: '10px', alignItems: 'center' }}>
                                                <span style={{ textTransform: 'uppercase', background: '#f5f5f5', padding: '2px 6px', borderRadius: '4px' }}>{group.isBatch ? `${group.items.length} Generations` : group.templateDesc}</span>
                                                <span>{new Date(group.time).toLocaleDateString()}</span>
                                                {!group.isBatch && group.items[0].seo_data && group.items[0].seo_data.score && (
                                                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: group.items[0].seo_data.score >= 80 ? 'var(--accent-green)' : group.items[0].seo_data.score >= 50 ? 'var(--accent-orange)' : '#e74c3c', fontWeight: 'bold' }}>
                                                        <Activity size={12} /> {group.items[0].seo_data.score}/100 SEO
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            {group.isBatch ? (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        group.items.forEach(gen => deleteGeneration(gen.id, e));
                                                    }}
                                                    disabled={isClearingHistory}
                                                    style={{ background: '#fff5f5', border: '1px solid #f4c7c3', padding: '4px 8px', borderRadius: '4px', cursor: isClearingHistory ? 'not-allowed' : 'pointer', color: '#c0392b', opacity: isClearingHistory ? 0.6 : 1, display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: '600' }}
                                                    title="Delete Group"
                                                >
                                                    <Trash2 size={12} /> Delete Group
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={(e) => deleteGeneration(group.items[0].id, e)}
                                                    disabled={isClearingHistory}
                                                    style={{ background: 'none', border: 'none', cursor: isClearingHistory ? 'not-allowed' : 'pointer', color: '#e74c3c', opacity: isClearingHistory ? 0.6 : 1 }}
                                                    title="Delete"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                            {!group.isBatch && <ArrowRight size={18} color="var(--text-muted)" />}
                                        </div>
                                    </div>
                                    {group.isBatch && (
                                        <div style={{ paddingLeft: '10px', display: 'flex', flexDirection: 'column', gap: '8px', borderLeft: '2px solid #eaeaea', marginTop: '10px' }}>
                                            {group.items.map(gen => (
                                                <div key={gen.id} onClick={() => restoreGeneration(gen)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', padding: '10px 12px', borderRadius: '6px', background: '#fafafa', border: '1px solid #f0f0f0' }} title="Click to view">
                                                    <div style={{ fontSize: '13px' }}>
                                                        <span style={{ fontWeight: 'bold', color: 'var(--accent-green)', marginRight: '6px' }}>{getTemplateLabel(gen.template)}</span>
                                                        <span style={{ color: 'var(--text-main)' }}>{gen.topic}</span>
                                                    </div>
                                                    <ArrowRight size={14} color="var(--text-muted)" />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ));
                        })()}
                    </div>
                )}
            </motion.div>
        </div>
    );
}
