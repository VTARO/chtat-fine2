import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  messages: defineTable({
    userId: v.id("users"),
    content: v.string(),
    sender: v.union(v.literal("user"), v.literal("ai")),
    imageUrl: v.optional(v.string()), // For generated images
    searchResults: v.optional(v.string()), // JSON string of search results
  }).index("by_user", ["userId"]),
  
  userProfiles: defineTable({
    userId: v.id("users"),
    communicationStyle: v.optional(v.string()), // formal, casual, technical, etc.
    preferredTone: v.optional(v.string()), // friendly, professional, humorous, etc.
    interests: v.optional(v.array(v.string())), // topics user talks about
    conversationPatterns: v.optional(v.string()), // JSON string of patterns
    lastAnalyzed: v.optional(v.number()), // timestamp of last analysis
  }).index("by_user", ["userId"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
