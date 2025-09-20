import { v } from "convex/values";
import { query, mutation, internalQuery, internalMutation, internalAction } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: process.env.CONVEX_OPENAI_BASE_URL,
  apiKey: process.env.CONVEX_OPENAI_API_KEY,
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    const messages = await ctx.db
      .query("messages")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("asc")
      .collect();

    return messages;
  },
});

export const send = mutation({
  args: { content: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    // Insert user message
    await ctx.db.insert("messages", {
      userId,
      content: args.content,
      sender: "user",
    });

    // Schedule AI response and user analysis
    await ctx.scheduler.runAfter(0, internal.messages.generateAIResponse, {
      userId,
      userMessage: args.content,
    });
    
    // Analyze user style every 5 messages
    const messageCount = await ctx.db
      .query("messages")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    
    if (messageCount.length % 5 === 0) {
      await ctx.scheduler.runAfter(1000, internal.messages.analyzeUserStyle, {
        userId,
      });
    }
  },
});

export const generateAIResponse = internalAction({
  args: { userId: v.id("users"), userMessage: v.string() },
  handler: async (ctx, args) => {
    // Get user profile and recent messages
    const [userProfile, messages] = await Promise.all([
      ctx.runQuery(internal.messages.getUserProfile, { userId: args.userId }),
      ctx.runQuery(internal.messages.getRecentMessages, { userId: args.userId }),
    ]);

    // Check if user is asking for image generation
    const imageKeywords = ["generate image", "create image", "draw", "make a picture", "generate a picture", "create a picture"];
    const isImageRequest = imageKeywords.some(keyword => 
      args.userMessage.toLowerCase().includes(keyword)
    );

    // Check if user is asking for web search
    const searchKeywords = ["search", "look up", "find information", "what's happening", "current", "latest", "news about"];
    const isSearchRequest = searchKeywords.some(keyword => 
      args.userMessage.toLowerCase().includes(keyword)
    ) || args.userMessage.includes("?");

    let searchResults = null;
    let imageUrl = null;

    try {
      // Handle image generation
      if (isImageRequest) {
        const imageResponse = await openai.images.generate({
          model: "dall-e-3",
          prompt: args.userMessage,
          n: 1,
          size: "1024x1024",
        });
        imageUrl = imageResponse.data?.[0]?.url || null;
      }

      // Handle web search (simulated - in production you'd use a real search API)
      if (isSearchRequest && !isImageRequest) {
        // This is a placeholder for web search functionality
        // In production, you would integrate with a search API like Serper, Bing, or Google
        searchResults = {
          query: args.userMessage,
          results: [
            {
              title: "Search functionality coming soon",
              snippet: "Web search integration will be available with a proper search API key.",
              url: "#"
            }
          ]
        };
      }

      // Format messages for OpenAI
      const openaiMessages = messages.map((msg: any) => ({
        role: msg.sender === "user" ? "user" as const : "assistant" as const,
        content: msg.content,
      }));

      // Create adaptive system message based on user profile
      let systemMessage = {
        role: "system" as const,
        content: "You are Chat Fine, an enhanced AI assistant that can search the internet, generate images, and adapt to each user's unique communication style. You are helpful, knowledgeable, and personable.",
      };

      if (userProfile) {
        let adaptiveInstructions = "Based on your analysis of this user:\n";
        
        if (userProfile.communicationStyle) {
          adaptiveInstructions += `- Communication Style: ${userProfile.communicationStyle}\n`;
        }
        
        if (userProfile.preferredTone) {
          adaptiveInstructions += `- Preferred Tone: ${userProfile.preferredTone}\n`;
        }
        
        if (userProfile.interests && userProfile.interests.length > 0) {
          adaptiveInstructions += `- Interests: ${userProfile.interests.join(", ")}\n`;
        }
        
        if (userProfile.conversationPatterns) {
          try {
            const patterns = JSON.parse(userProfile.conversationPatterns);
            if (patterns.avgMessageLength) {
              adaptiveInstructions += `- Prefers ${patterns.avgMessageLength > 50 ? "detailed" : "concise"} responses\n`;
            }
            if (patterns.questionFrequency) {
              adaptiveInstructions += `- ${patterns.questionFrequency > 0.3 ? "Asks many questions" : "Makes more statements"}\n`;
            }
          } catch (e) {
            // Ignore parsing errors
          }
        }
        
        adaptiveInstructions += "\nAdapt your responses to match their style while maintaining your helpful and engaging personality.";
        
        systemMessage.content += "\n\n" + adaptiveInstructions;
      }

      // Add context about capabilities
      if (isImageRequest && imageUrl) {
        systemMessage.content += "\n\nYou have successfully generated an image for the user. Acknowledge this and describe what you created.";
      }

      if (searchResults) {
        systemMessage.content += `\n\nSearch results for "${searchResults.query}": ${JSON.stringify(searchResults.results)}. Use this information to provide a helpful response.`;
      }

      const completion = await openai.chat.completions.create({
        model: "gpt-4.1-nano",
        messages: [systemMessage, ...openaiMessages],
        max_tokens: 600,
        temperature: 0.8,
      });

      const aiResponse = completion.choices[0]?.message?.content;
      if (!aiResponse) {
        throw new Error("No response from AI");
      }

      // Save AI response to database
      await ctx.runMutation(internal.messages.saveAIResponse, {
        userId: args.userId,
        content: aiResponse,
        imageUrl: imageUrl || undefined,
        searchResults: searchResults ? JSON.stringify(searchResults) : undefined,
      });
    } catch (error) {
      console.error("AI processing error:", error);
      let errorMessage = "I'm experiencing some technical difficulties right now. Let me recalibrate and try again! 🔄";
      
      if (isImageRequest) {
        errorMessage = "I'm having trouble generating images right now. This feature requires additional API setup. Let me help you with something else! 🎨";
      } else if (isSearchRequest) {
        errorMessage = "Web search functionality is coming soon! I need a search API to be configured. For now, I can help with general knowledge and conversation. 🔍";
      }

      await ctx.runMutation(internal.messages.saveAIResponse, {
        userId: args.userId,
        content: errorMessage,
      });
    }
  },
});

export const analyzeUserStyle = internalAction({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    // Get user's recent messages for analysis
    const messages = await ctx.runQuery(internal.messages.getUserMessages, {
      userId: args.userId,
      limit: 20,
    });

    const userMessages = messages.filter((msg: any) => msg.sender === "user");
    
    if (userMessages.length < 3) return; // Need enough data

    // Analyze with OpenAI
    const analysisPrompt = `Analyze this user's communication style based on their messages. Provide a JSON response with:
- communicationStyle: (formal/casual/technical/creative/etc.)
- preferredTone: (friendly/professional/humorous/direct/etc.)
- interests: array of topics they seem interested in
- patterns: object with avgMessageLength, questionFrequency, emotionLevel

Messages to analyze:
${userMessages.map((msg: any) => `"${msg.content}"`).join('\n')}

Respond only with valid JSON.`;

    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4.1-nano",
        messages: [{ role: "user", content: analysisPrompt }],
        max_tokens: 400,
        temperature: 0.3,
      });

      const analysisResult = completion.choices[0]?.message?.content;
      if (!analysisResult) return;

      // Parse and save analysis
      const analysis = JSON.parse(analysisResult);
      
      await ctx.runMutation(internal.messages.updateUserProfile, {
        userId: args.userId,
        communicationStyle: analysis.communicationStyle,
        preferredTone: analysis.preferredTone,
        interests: analysis.interests || [],
        conversationPatterns: JSON.stringify(analysis.patterns || {}),
      });
    } catch (error) {
      console.error("Analysis error:", error);
    }
  },
});

export const getRecentMessages = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(15);

    return messages.reverse();
  },
});

export const getUserMessages = internalQuery({
  args: { userId: v.id("users"), limit: v.number() },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(args.limit);

    return messages.reverse();
  },
});

export const getUserProfile = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();

    return profile;
  },
});

export const updateUserProfile = internalMutation({
  args: {
    userId: v.id("users"),
    communicationStyle: v.string(),
    preferredTone: v.string(),
    interests: v.array(v.string()),
    conversationPatterns: v.string(),
  },
  handler: async (ctx, args) => {
    const existingProfile = await ctx.db
      .query("userProfiles")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();

    if (existingProfile) {
      await ctx.db.patch(existingProfile._id, {
        communicationStyle: args.communicationStyle,
        preferredTone: args.preferredTone,
        interests: args.interests,
        conversationPatterns: args.conversationPatterns,
        lastAnalyzed: Date.now(),
      });
    } else {
      await ctx.db.insert("userProfiles", {
        userId: args.userId,
        communicationStyle: args.communicationStyle,
        preferredTone: args.preferredTone,
        interests: args.interests,
        conversationPatterns: args.conversationPatterns,
        lastAnalyzed: Date.now(),
      });
    }
  },
});

export const saveAIResponse = internalMutation({
  args: { 
    userId: v.id("users"), 
    content: v.string(),
    imageUrl: v.optional(v.string()),
    searchResults: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("messages", {
      userId: args.userId,
      content: args.content,
      sender: "ai",
      imageUrl: args.imageUrl,
      searchResults: args.searchResults,
    });
  },
});
