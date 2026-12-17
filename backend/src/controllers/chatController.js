import Chat from "../models/Chat.js";
import { generateGeminiResponse } from "../utils/gemini.js";
import { PROMPTS } from "../utils/prompts.js";
import { extractTextFromFile } from "../utils/fileExtractor.js";
import { runLearningAgent } from "../services/agentService.js";
import { sanitizeInput } from "../utils/security.js";

const formatHistory = (messages) => {
  return messages.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n');
};

/*
========================================
        CREATE NEW CHAT
========================================
*/
export const createNewChat = async (req, res) => {
  console.log("createNewChat called by user:", req.user?._id);
  try {
    const { greeting } = req.body;
    const initialGreeting = greeting ? `${greeting}! I'm Kynara. How can I help you today?` : "Hello! I'm Kynara. How can I help you today?";

    const chat = await Chat.create({
      user: req.user._id,
      title: "New Thread",
      messages: [
        {
          role: "assistant",
          content: initialGreeting
        }
      ],
    });
    console.log("Chat created successfully:", chat._id);

    res.status(201).json(chat);
  } catch (error) {
    console.error("CREATE CHAT ERROR:", error);
    res.status(500).json({ message: "Failed to create chat" });
  }
};

/*
========================================
        GET ALL USER CHATS (SIDEBAR)
========================================
*/
export const getUserChats = async (req, res) => {
  console.log("getUserChats called by user:", req.user?._id);
  try {
    const chats = await Chat.find({
      user: req.user._id,
      isArchived: { $ne: true } // Exclude archived
    })
      .select("_id title updatedAt")
      .sort({ updatedAt: -1 });

    res.json(chats);
  } catch (error) {
    console.error("GET CHATS ERROR:", error);
    res.status(500).json({ message: "Failed to fetch chats" });
  }
};

/*
========================================
        GET ARCHIVED CHATS
========================================
*/
export const getArchivedChats = async (req, res) => {
  try {
    const chats = await Chat.find({
      user: req.user._id,
      isArchived: true
    })
      .select("_id title updatedAt")
      .sort({ updatedAt: -1 });

    res.json(chats);
  } catch (error) {
    console.error("GET ARCHIVED CHATS ERROR:", error);
    res.status(500).json({ message: "Failed to fetch archived chats" });
  }
};

/*
========================================
        ARCHIVE CHAT
========================================
*/
export const archiveChat = async (req, res) => {
  try {
    const chat = await Chat.findOneAndUpdate(
      { _id: req.params.chatId, user: req.user._id },
      { isArchived: true },
      { new: true }
    );
    if (!chat) return res.status(404).json({ message: "Chat not found" });
    res.json({ message: "Chat archived", chat });
  } catch (error) {
    res.status(500).json({ message: "Failed to archive chat" });
  }
};

/*
========================================
        UNARCHIVE CHAT
========================================
*/
export const unarchiveChat = async (req, res) => {
  try {
    const chat = await Chat.findOneAndUpdate(
      { _id: req.params.chatId, user: req.user._id },
      { isArchived: false },
      { new: true }
    );
    if (!chat) return res.status(404).json({ message: "Chat not found" });
    res.json({ message: "Chat unarchived", chat });
  } catch (error) {
    res.status(500).json({ message: "Failed to unarchive chat" });
  }
};

/*
========================================
        RENAME CHAT
========================================
*/
export const renameChat = async (req, res) => {
  try {
    const { title } = req.body;
    if (!title) return res.status(400).json({ message: "Title is required" });

    const chat = await Chat.findOneAndUpdate(
      { _id: req.params.chatId, user: req.user._id },
      { title },
      { new: true }
    );
    if (!chat) return res.status(404).json({ message: "Chat not found" });
    res.json({ message: "Chat renamed", chat });
  } catch (error) {
    res.status(500).json({ message: "Failed to rename chat" });
  }
};

/*
========================================
        DELETE CHAT (PERMANENT)
========================================
*/
export const deleteChat = async (req, res) => {
  try {
    const chat = await Chat.findOneAndDelete({
      _id: req.params.chatId,
      user: req.user._id
    });
    if (!chat) return res.status(404).json({ message: "Chat not found" });
    res.json({ message: "Chat deleted permanently" });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete chat" });
  }
};

/*
========================================
        GET SINGLE CHAT HISTORY
========================================
*/
export const getChatHistory = async (req, res) => {
  try {
    const chat = await Chat.findOne({
      _id: req.params.chatId,
      user: req.user._id,
    });

    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    res.json(chat.messages);
  } catch (error) {
    console.error("GET CHAT HISTORY ERROR:", error);
    res.status(500).json({ message: "Failed to fetch chat history" });
  }
};

/*
========================================
        SEND MESSAGE
========================================
*/
/*
========================================
        SEND MESSAGE
========================================
*/
export const sendMessage = async (req, res) => {
  try {
    const { message, chatId, action, targetLanguage, attachments, deepSearch, conciseMode, persona, englishMode } = req.body;

    if ((!message && !action && (!attachments || attachments.length === 0)) || !chatId) {
      console.warn("Missing message, action, or attachments; or missing chatId");
      return res.status(400).json({ message: "Content and chatId required" });
    }

    const chat = await Chat.findOne({
      _id: chatId,
      user: req.user._id,
    });

    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    let prompt = "";
    let isAction = false;

    // Handle special actions
    if (action) {
      isAction = true;
      switch (action.toLowerCase()) {
        case 'summarize':
          prompt = PROMPTS.SUMMARIZE(message);
          break;
        case 'humanize':
          prompt = PROMPTS.HUMANIZE(message);
          break;
        case 'explain':
          prompt = PROMPTS.EXPLAIN_SIMPLY(message);
          break;
        case 'translate':
          prompt = PROMPTS.TRANSLATE(message, targetLanguage || 'English');
          break;
        case 'grammar':
          prompt = PROMPTS.IMPROVE_GRAMMAR(message);
          break;
        case 'regenerate':
          const lastAssistantMessage = [...chat.messages].reverse().find(m => m.role === 'assistant');
          if (lastAssistantMessage) {
            prompt = PROMPTS.REGENERATE() + "\n\nPrevious Answer:\n" + lastAssistantMessage.content;
          } else {
            prompt = message; // Fallback
          }
          break;
        default:
          prompt = message;
      }
    } else {
      // Add user message to history
      const cleanMessage = sanitizeInput(message || "", 4000);
      chat.messages.push({
        role: "user",
        content: cleanMessage,
        attachments: attachments || [],
      });

      // Get conversation history (excluding the message we just added)
      const history = formatHistory(chat.messages.slice(0, -1));
      let contextInfo = "";
      console.log(`[CHAT] Processing message from user. Input length: ${cleanMessage.length}. Attachments: ${attachments?.length || 0}`);

      if (attachments?.length > 0) {
        // Extract text context from files in parallel
        console.log("[CHAT] Extracting text from attachments...");
        const extractionPromises = attachments.map(async (file) => {
          console.log(`[CHAT] Attempting extraction for: ${file.name} (${file.url})`);
          const text = await extractTextFromFile(file.url);
          if (text) {
            console.log(`[CHAT] Extracted ${text.length} chars from ${file.name}`);
            return `\n--- Content from ${file.name} ---\n${text}\n--- End of File content ---\n`;
          } else {
            console.warn(`[CHAT] No text extracted from ${file.name}`);
            return "";
          }
        });
        const extractedTexts = await Promise.all(extractionPromises);
        contextInfo = extractedTexts.join("\n").trim();
      }

      if (contextInfo) {
        console.log("[CHAT] Context successfully added to prompt.");
      } else if (attachments?.length > 0) {
        console.error("[CHAT] Attachments present but context is EMPTY!");
      }

      let userMsg = (contextInfo ? `CONTEXT FROM ATTACHED FILES:\n${contextInfo}\n\nUSER MESSAGE: ` : "") + cleanMessage;
      
      let systemInstructions = "";
      if (englishMode) {
          const { scenario, personality, difficulty, trainingMode, userGoal, nativeMode, hintRequested } = req.body;
          const historyText = formatHistory(chat.messages.slice(0, -1));
          systemInstructions = PROMPTS.ENGLISH_COACH(historyText, cleanMessage, scenario, personality, difficulty, trainingMode, userGoal, nativeMode, hintRequested);
          console.log(`[ENGLISH_COACH] Mode: ${trainingMode}, Scen: ${scenario}, Goal: ${userGoal}`);
      } else {
          if (deepSearch) {
            systemInstructions = "You are operating in DEEP SEARCH mode. You MUST perform an extremely deep, comprehensive, and highly detailed analysis. Think step-by-step and provide an exhaustive, multi-paragraph, and highly elaborate response utilizing structured reasoning. Make the answer as long and detailed as possible. Do not mention you are following a system command.";
          } else if (conciseMode) {
            systemInstructions = "You MUST provide a direct, single-word or single-sentence answer only. Be extremely concise. Do not explain unless explicitly asked. Do not mention you are following a system command.";
          }
          
          if (persona === 'creative') {
            systemInstructions += "\nRespond in a highly creative, engaging, playful, and imaginative tone. Use vivid language.";
          } else if (persona === 'technical') {
            systemInstructions += "\nRespond in a highly technical, precise, and analytical tone. Focus on accuracy, structure, and professional domain knowledge.";
          }
      }

      prompt = {
        useAgent: true,
        userMsg,
        history,
        systemInstructions,
        turnEventId: `${chat._id}_${chat.messages.length}`,
      };
    }

    // Parallel Execution: Generate Response (via RAG + Agent or Action) + Title
    const replyPromise =
      typeof prompt === "object" && prompt.useAgent
        ? runLearningAgent({
            userId: req.user._id,
            message: prompt.userMsg,
            historyText: prompt.history,
            systemInstructions: prompt.systemInstructions,
            turnEventId: prompt.turnEventId,
          })
        : generateGeminiResponse(prompt).then((text) => ({
            reply: text,
            citations: [],
            toolTrace: [],
            ragMeta: null,
          }));

    const isDefaultTitle = !chat.title || chat.title === "New Thread" || chat.title === "New Chat";
    const hasUserMessage = chat.messages.some(m => m.role === "user");

    let titlePromise = Promise.resolve(null);
    if (!isAction && isDefaultTitle && hasUserMessage) {
      const userPromptForTitle = message || formatHistory(chat.messages.filter(m => m.role === "user"));
      titlePromise = generateGeminiResponse(PROMPTS.GENERATE_TITLE(userPromptForTitle)).catch(err => {
        console.error("Title generation failed:", err.message);
        return null;
      });
    }

    const [agentResult, generatedTitle] = await Promise.all([replyPromise, titlePromise]);
    const reply = agentResult.reply;
    
    if (englishMode) {
        console.log(`[ENGLISH_COACH] AI Reply: ${reply.substring(0, 100)}...`);
    }

    // Add assistant response
    chat.messages.push({
      role: "assistant",
      content: reply,
      citations: agentResult.citations || [],
      ragFallback: Boolean(agentResult.ragMeta?.usedFallback),
    });

    // Update Title if generated (or fallback to first user message snippet)
    let newTitle = null;
    if (generatedTitle) {
      newTitle = generatedTitle.trim().replace(/^["'*#]+|["'*#.]+$/g, '').split('\n')[0].trim();
    } else if (!isAction && isDefaultTitle && message?.trim()) {
      newTitle = message.trim().slice(0, 40) + (message.trim().length > 40 ? "..." : "");
    }
    if (newTitle) {
      chat.title = newTitle;
    }

    await chat.save();
    res.json({
      reply,
      newTitle,
      citations: agentResult.citations || [],
      toolTrace: agentResult.toolTrace || [],
      ragMeta: agentResult.ragMeta || null,
    });
  } catch (error) {
    console.error("SEND MESSAGE ERROR:", error);
    res.status(500).json({ message: error.message || "Chat failed" });
  }
};
