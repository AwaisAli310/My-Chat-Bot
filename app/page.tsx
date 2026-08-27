// "use client";

// import { useState } from "react";
// import { useChat } from "@ai-sdk/react";
// import { DefaultChatTransport } from "ai";

// export default function Home() {
//   const [input, setInput] = useState("");

//   const { messages, sendMessage, status } = useChat({
//     transport: new DefaultChatTransport({
//       api: "/api/chat",
//     }),
//   });

//   const handleSubmit = (e: React.FormEvent) => {
//     e.preventDefault();

//     if (!input.trim()) return;

//     sendMessage({
//       text: input,
//     });

//     setInput("");
//   };

//   return (
//     <main className="mx-auto flex min-h-screen max-w-3xl flex-col p-8">
//       <h1 className="mb-8 text-3xl font-bold">
//         AI SDK Chatbot
//       </h1>

//       <div className="flex-1 space-y-4">
//         {messages.map((message) => (
//           <div key={message.id}>
//             <strong>
//               {message.role === "user" ? "You" : "AI"}:
//             </strong>

//             <div className="mt-1">
//               {message.parts.map((part, index) => {
//                 if (part.type === "text") {
//                   return (
//                     <span key={index}>
//                       {part.text}
//                     </span>
//                   );
//                 }

//                 return null;
//               })}
//             </div>
//           </div>
//         ))}
//       </div>

//       <form
//         onSubmit={handleSubmit}
//         className="mt-8 flex gap-2"
//       >
//         <input
//           value={input}
//           onChange={(e) => setInput(e.target.value)}
//           placeholder="Ask me anything..."
//           className="flex-1 rounded border p-3"
//         />

//         <button
//           type="submit"
//           disabled={status !== "ready"}
//           className="rounded bg-black px-5 py-3 text-white"
//         >
//           Send
//         </button>
//       </form>
//     </main>
//   );
// }


"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";

export default function Home() {
  const [input, setInput] = useState("");

  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
    }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!input.trim()) return;

    sendMessage({
      text: input,
    });

    setInput("");
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b14] text-white">
      {/* Background glow */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-purple-600/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/10 blur-3xl" />

        {/* Grid */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "50px 50px",
          }}
        />
      </div>

      {/* Main container */}
      <div className="relative mx-auto flex min-h-screen max-w-4xl flex-col px-4 py-6">
        
        {/* Header */}
        <header className="mb-6 flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-4 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 text-xl shadow-lg shadow-purple-500/20">
              ✦
            </div>

            <div>
              <h1 className="font-semibold">AI Assistant</h1>
              <p className="text-xs text-gray-400">
                Powered by Gemini
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-gray-300">
            <span className="h-2 w-2 rounded-full bg-green-400 shadow-lg shadow-green-400/50" />
            Online
          </div>
        </header>

        {/* Chat area */}
        <div className="flex-1 overflow-y-auto rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur-xl md:p-8">
          
          {messages.length === 0 ? (
            <div className="flex min-h-[500px] flex-col items-center justify-center text-center">
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-purple-500/20 to-blue-500/20 text-4xl shadow-xl">
                ✨
              </div>

              <h2 className="text-3xl font-bold">
                How can I help you?
              </h2>

              <p className="mt-3 max-w-md text-gray-400">
                Ask me anything. I can help you with coding,
                learning, ideas, explanations, and much more.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <button
                  onClick={() =>
                    setInput("Explain React in simple words")
                  }
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-gray-300 transition hover:bg-white/10"
                >
                  💡 Explain React
                </button>

                <button
                  onClick={() =>
                    setInput("Give me a JavaScript coding challenge")
                  }
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-gray-300 transition hover:bg-white/10"
                >
                  💻 Coding challenge
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.role === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-5 py-3 ${
                      message.role === "user"
                        ? "rounded-br-md bg-gradient-to-r from-purple-600 to-blue-600 shadow-lg shadow-purple-500/10"
                        : "rounded-bl-md border border-white/10 bg-white/[0.07]"
                    }`}
                  >
                    <div className="mb-1 text-xs font-medium text-gray-300">
                      {message.role === "user" ? "You" : "AI Assistant"}
                    </div>

                    <div className="whitespace-pre-wrap text-sm leading-7 text-gray-100">
                      {message.parts.map((part, index) => {
                        if (part.type === "text") {
                          return (
                            <span key={index}>
                              {part.text}
                            </span>
                          );
                        }

                        return null;
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="mt-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-2 shadow-xl backdrop-blur-xl"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me anything..."
            className="flex-1 bg-transparent px-4 py-3 text-sm text-white outline-none placeholder:text-gray-500"
          />

          <button
            type="submit"
            disabled={status !== "ready" || !input.trim()}
            className="rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-5 py-3 text-sm font-medium transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
          >
            Send ↑AI 
          </button>
        </form>

        <p className="mt-3 text-center text-xs text-gray-600">
          made by Malik Awais.
        </p>
      </div>
    </main>
  );
}