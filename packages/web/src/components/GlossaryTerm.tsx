import React, { createContext, useContext, useState } from 'react';
import { AccountingGlossaryTerm, lookupAccountingTerm } from '@ledger-studio/accounting-engine';
import { BookOpen, X } from 'lucide-react';

const GlossaryCtx = createContext<{ openTerm: (t: string) => void }>({ openTerm: () => {} });

export const GlossaryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [entry, setEntry] = useState<AccountingGlossaryTerm | null>(null);

  const openTerm = (t: string) => {
    const found = lookupAccountingTerm(t);
    if (found) setEntry(found);
  };

  return (
    <GlossaryCtx.Provider value={{ openTerm }}>
      {children}
      {entry && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Definition of ${entry.term}`}
          onClick={() => setEntry(null)}
        >
          <div className="modal-card stack-sm" onClick={(e) => e.stopPropagation()}>
            <div className="row-between">
              <div className="row-wrap">
                <BookOpen size={18} color="var(--accent-gold)" />
                <h3 style={{ fontSize: 20, textTransform: 'capitalize' }}>{entry.term}</h3>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setEntry(null)}>
                <X size={15} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 15 }}>{entry.definition}</p>
            {entry.formula && (
              <div className="callout callout-blue mono" style={{ fontSize: 13 }}>
                {entry.formula}
              </div>
            )}
            <div className="panel-subtle" style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--accent-gold)' }}>Example: </strong>
              {entry.example}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Your place and unfinished entries remain preserved behind this card.
            </div>
          </div>
        </div>
      )}
    </GlossaryCtx.Provider>
  );
};

export const Term: React.FC<{ word: string; children?: React.ReactNode }> = ({ word, children }) => {
  const { openTerm } = useContext(GlossaryCtx);
  return (
    <button
      type="button"
      className="glossary-trigger"
      onClick={(e) => {
        e.stopPropagation();
        openTerm(word);
      }}
      title={`Click for U.S. GAAP definition of "${word}"`}
    >
      {children ?? word}
    </button>
  );
};
