import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../convex/_generated/api";

export function ChatPage() {
  const messages = useQuery(api.messages.list) || [];
  const sendMessage = useMutation(api.messages.send);
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || isLoading) return;

    const messageToSend = newMessage.trim();
    setNewMessage("");
    setIsLoading(true);

    try {
      await sendMessage({ content: messageToSend });
    } catch (error) {
      console.error("Failed to send message:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full max-w-6xl mx-auto">
      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-6">
        {messages.length === 0 ? (
          <div className="text-center text-gray-400 mt-8 sm:mt-12 px-4">
            <div className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-r from-emerald-400/20 to-teal-500/20 rounded-full flex items-center justify-center mx-auto mb-6 border border-emerald-500/30">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full flex items-center justify-center">
                <span className="text-white font-bold text-sm sm:text-base">CF</span>
              </div>
            </div>
            <h3 className="text-xl sm:text-2xl font-semibold mb-3 text-gray-200">Welcome to Chat Fine</h3>
            <p className="text-base sm:text-lg mb-2">Your Enhanced AI Assistant</p>
            <div className="text-sm sm:text-base text-gray-500 space-y-1">
              <p>• Search the internet for real-time information</p>
              <p>• Generate images from text descriptions</p>
              <p>• Adapt to your unique communication style</p>
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message._id}
              className={`flex ${
                message.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div className={`flex items-start space-x-2 sm:space-x-3 max-w-[85%] sm:max-w-2xl ${
                message.sender === "user" ? "flex-row-reverse space-x-reverse" : ""
              }`}>
                {/* Avatar */}
                <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                  message.sender === "user" 
                    ? "bg-gradient-to-r from-purple-500 to-pink-500" 
                    : "bg-gradient-to-r from-emerald-400 to-teal-500"
                }`}>
                  <span className="text-white font-semibold text-xs sm:text-sm">
                    {message.sender === "user" ? "U" : "CF"}
                  </span>
                </div>
                
                {/* Message Bubble */}
                <div className={`px-4 py-3 sm:px-6 sm:py-4 rounded-2xl ${
                  message.sender === "user"
                    ? "bg-gradient-to-r from-purple-600 to-pink-600 text-white"
                    : "bg-gray-800 text-gray-100 border border-emerald-500/20"
                } shadow-lg`}>
                  {message.imageUrl ? (
                    <div className="space-y-3">
                      <img 
                        src={message.imageUrl} 
                        alt="Generated image" 
                        className="max-w-full h-auto rounded-lg shadow-md"
                        style={{ maxHeight: "300px" }}
                      />
                      {message.content && (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
                  )}
                  <p className={`text-xs mt-2 ${
                    message.sender === "user" ? "text-purple-200" : "text-gray-400"
                  }`}>
                    {new Date(message._creationTime).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            </div>
          ))
        )}
        
        {isLoading && (
          <div className="flex justify-start">
            <div className="flex items-start space-x-2 sm:space-x-3 max-w-[85%] sm:max-w-2xl">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 flex items-center justify-center flex-shrink-0">
                <span className="text-white font-semibold text-xs sm:text-sm">CF</span>
              </div>
              <div className="bg-gray-800 border border-emerald-500/20 px-4 py-3 sm:px-6 sm:py-4 rounded-2xl shadow-lg">
                <div className="flex items-center space-x-3">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: "0.1s" }}></div>
                    <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                  </div>
                  <span className="text-sm text-gray-400">Chat Fine is thinking...</span>
                </div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      <div className="border-t border-gray-700 bg-gray-800/50 backdrop-blur-sm p-4 sm:p-6">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-4">
          <div className="flex-1 relative">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Ask me anything, search the web, or generate images..."
              disabled={isLoading}
              className="w-full px-4 py-3 sm:px-6 sm:py-4 bg-gray-700 border border-gray-600 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent disabled:opacity-50 text-gray-100 placeholder-gray-400 transition-all text-sm sm:text-base"
            />
            <div className="absolute right-3 sm:right-4 top-1/2 transform -translate-y-1/2">
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
            </div>
          </div>
          <button
            type="submit"
            disabled={!newMessage.trim() || isLoading}
            className="px-6 py-3 sm:px-8 sm:py-4 bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-2xl hover:from-emerald-600 hover:to-teal-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-semibold shadow-lg text-sm sm:text-base"
          >
            Send
          </button>
        </form>
        <div className="mt-3 text-center">
          <p className="text-xs text-gray-500 px-4">
            Chat Fine can search the internet, generate images, and adapts to your communication style
          </p>
        </div>
      </div>
    </div>
  );
}
