import { Authenticated, Unauthenticated, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { SignInForm } from "./SignInForm";
import { SignOutButton } from "./SignOutButton";
import { Toaster } from "sonner";
import { ChatPage } from "./ChatPage";

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-900">
      <Authenticated>
        <header className="sticky top-0 z-10 bg-gray-800/90 backdrop-blur-sm h-16 flex justify-between items-center border-b border-emerald-500/20 shadow-lg px-4">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">CF</span>
            </div>
            <h2 className="text-xl font-semibold bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">
              Chat Fine
            </h2>
          </div>
          <SignOutButton />
        </header>
        <main className="flex-1">
          <ChatPage />
        </main>
      </Authenticated>
      
      <Unauthenticated>
        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-md mx-auto">
            <Content />
          </div>
        </main>
      </Unauthenticated>
      
      <Toaster theme="dark" />
    </div>
  );
}

function Content() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <div className="text-center">
        <div className="mb-6">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-white font-bold text-xl sm:text-2xl">CF</span>
          </div>
        </div>
        <h1 className="text-4xl sm:text-5xl font-bold bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent mb-4">
          Chat Fine
        </h1>
        <p className="text-lg sm:text-xl text-gray-300 mb-2">Your Enhanced AI Assistant</p>
        <p className="text-sm sm:text-base text-gray-400 px-4">
          Chat with AI that can search the internet, generate images, and adapt to your style
        </p>
      </div>
      <SignInForm />
    </div>
  );
}
