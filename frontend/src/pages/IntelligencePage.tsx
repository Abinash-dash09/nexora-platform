import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Sparkles, Send, BookOpen } from 'lucide-react';
import { api } from '../services/api';

const QUICK_QUESTIONS = [
  'How many leave requests are pending?',
  'Explain our leave policy and approval rules.',
  'What are the major attendance issues right now?',
  'Which payroll records require review?',
];

export const IntelligencePage: React.FC = () => {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<any[]>([]);

  const askMut = useMutation({
    mutationFn: (q: string) => api.post('/dashboard/intelligence/ask', { question: q }),
    onSuccess: (res) => {
      setHistory((prev) => [...prev, res.data]);
      setQuestion('');
    },
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="nexora-card p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#1F1A17] text-white">
            <Sparkles className="w-5 h-5 text-[#F97316]" />
          </div>
          <div>
            <h2 className="text-sm font-bold">NEXORA HR Intelligence Assistant</h2>
            <p className="text-xs text-[#86695A]">
              Permission-aware RAG over HR policy documents + controlled read-only workforce analytics.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => askMut.mutate(q)}
              className="px-3 py-1.5 rounded-lg bg-[#FFF1E6] hover:bg-[#FDE6D2] text-xs font-medium text-[#1F1A17] transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (question.trim()) askMut.mutate(question.trim());
          }}
          className="flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about HR policies, attendance, leave, or payroll..."
            className="flex-1 px-4 py-2.5 rounded-lg border border-[#FDE6D2] text-sm focus:outline-none focus:border-[#F97316]"
          />
          <button type="submit" disabled={askMut.isPending || !question.trim()} className="nexora-btn-primary">
            <Send className="w-4 h-4" /> Ask
          </button>
        </form>
      </div>

      <div className="space-y-4">
        {history.map((item, idx) => (
          <div key={idx} className="nexora-card p-5 space-y-3">
            <div className="text-xs font-semibold text-[#F97316]">Q: {item.question}</div>
            <div className="text-sm text-[#1F1A17] whitespace-pre-wrap leading-relaxed">{item.answer}</div>
            {item.sources?.length > 0 && (
              <div className="pt-2 border-t border-[#FDE6D2] flex flex-wrap items-center gap-2 text-xs text-[#86695A]">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Sources:</span>
                {item.sources.map((s: string, i: number) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-[#FFF1E6] text-[#1F1A17]">{s}</span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
