import { useState } from "react";
import { ChevronDownIcon } from "./icons";
const FAQ_ITEMS = [
    {
        id: "formats",
        question: "Which study file formats can I upload into a course",
        answer: "You can upload PDF, plain text (.txt), and Markdown (.md) notes up to 10 MB per file. Study Loop splits them into page-indexed chunks so Finn always points back to the exact file and page.",
    },
    {
        id: "grounding",
        question: "Does Finn answer from my notes or guess from the web",
        answer: "Finn retrieves relevant excerpts from your course material first and names the file and page in every grounded reply. If the answer is not in your files, Finn says so explicitly and labels any extra explanation as general knowledge.",
    },
    {
        id: "language",
        question: "Can I ask questions in Roman Urdu or switch languages",
        answer: "Yes. Finn replies in the language you write in, including English and Roman Urdu, while keeping the same hint-first, step-by-step, check-question tutoring structure.",
    },
    {
        id: "weak-topics",
        question: "How does Study Loop spot my weak topics",
        answer: "Quizzes are graded on the server, never in the browser. Each attempt updates your topic progress score, highlights areas below mastery in your dashboard, and feeds Today’s Plan with focused review tasks.",
    },
    {
        id: "join",
        question: "How do classmates and teachers study together",
        answer: "Every student gets private Study Sets with folders, files, quizzes, and Flashcards. Classmates can message each other by /@handle and share study materials inside chat.",
    },
    {
        id: "teachers",
        question: "What can teachers see in the Teacher View",
        answer: "Approved teachers see only their own courses, enrolled students’ quiz scores and weak topics, and unsolved community posts that need an answer or moderation.",
    },
];
export function FaqAccordion() {
    const [openId, setOpenId] = useState(FAQ_ITEMS[0].id);
    return (<div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-card transition-shadow duration-300 hover:shadow-[0_12px_30px_rgba(43,35,32,0.05)]">
      {FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            return (<div key={item.id} className={`transition-colors duration-200 ${isOpen ? "bg-mist/30" : "bg-card"}`}>
            <button type="button" aria-expanded={isOpen} aria-controls={`faq-panel-${item.id}`} onClick={() => setOpenId(isOpen ? null : item.id)} className="group flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-5 text-left transition-colors duration-200 hover:bg-mist/50">
              <span className="flex items-center gap-3 font-serif text-[18px] font-medium leading-[1.35] text-ink">
                <span aria-hidden="true" className={`h-5 w-1 shrink-0 rounded-full transition-[background-color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${isOpen
                    ? "scale-y-100 bg-teal"
                    : "scale-y-50 bg-hairline group-hover:scale-y-75 group-hover:bg-teal/60"}`}/>
                <span>{item.question}</span>
              </span>
              <ChevronDownIcon className={`shrink-0 text-ink-muted transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:text-teal ${isOpen ? "rotate-180 text-teal" : "rotate-0"}`}/>
            </button>

            <div id={`faq-panel-${item.id}`} aria-hidden={!isOpen} className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${isOpen
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0"}`}>
              <div className="overflow-hidden">
                <p className="m-0 pr-6 pb-5 pl-10 text-[16px] leading-[1.6] text-ink-muted">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>);
        })}
    </div>);
}
