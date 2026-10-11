"use client";
import { useState } from "react";
import {
  MessageSquare,
  AtSign,
  History,
  Plus,
  GitBranch,
  ShieldCheck,
  ChevronRight,
  Check,
} from "lucide-react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Checkpoint,
  PromptInput,
  PromptInputAttachment,
  PromptInputSubmit,
  PromptInputTextarea,
  Sources,
} from "@/components/ai-elements/research";
import {
  applyProposal,
  now,
  propose,
  uid,
  type ChatProposal,
  type Investigation,
} from "@/lib/research-studio/model";
import { useStudio } from "./context";
import { branchReadiness } from "@/lib/research-studio/presentation";
import { Button } from "./primitives";
import { ProposalCard } from "./proposal-card";
import { SourceCard } from "./source-card";
import { proposalChanges } from "@/lib/research-studio/presentation";
export function ResearchCopilot({
  initialProposalId,
  selectedId,
  preview,
  onPreview,
  inspectSource,
}: {
  initialProposalId?: string;
  selectedId: string;
  preview: string | null;
  onPreview: (id: string | null) => void;
  inspectSource: (id: string) => void;
}) {
  const { item, workspace, store } = useStudio();
  const [history, setHistory] = useState(
      !!initialProposalId &&
        item?.proposals.find((p) => p.id === initialProposalId)?.status !== "Pending",
    ),
    [historyQuery, setHistoryQuery] = useState(""),
    [focusedProposal, setFocusedProposal] = useState<string | null>(initialProposalId || null),
    [error, setError] = useState("");
  if (!item) return null;
  const { prompt, context, attachmentIds } = item.chatDraft;
  const branch = item.plan.branches.find((b) => b.id === selectedId);
  const checkpoints = [...item.history]
    .reverse()
    .filter((r) => `${r.number} ${r.label}`.toLowerCase().includes(historyQuery.toLowerCase()));
  const commitChat = (mutate: (next: Investigation) => void) => {
    const next = structuredClone(workspace);
    const selected = next.investigations.find((i) => i.id === item.id)!;
    mutate(selected);
    store.commit(next);
  };
  const setPrompt = (value: string | ((previous: string) => string)) =>
    commitChat((next) => {
      next.chatDraft.prompt = typeof value === "function" ? value(next.chatDraft.prompt) : value;
    });
  const send = () => {
    if (!prompt.trim()) return;
    const proposal = context === "selected" ? propose(item, selectedId, prompt) : null;
    if (proposal) proposal.changes = proposalChanges(item, proposal) || undefined;
    const reply = proposal
      ? "The proposed changes are ready to review. Your current plan is preserved until you apply them."
      : context !== "selected"
        ? "Whole-plan context selected. To propose a branch change, select a branch and switch context to Selected branch. Live AI is not connected."
        : !branch
          ? "Select a research branch first. I can split enterprise and SMB research, add a question, or add independent validation."
          : "Live AI is not connected. Local planning rules support enterprise/SMB splits, independent validation, and ‘Add question: …’. For other changes, edit the branch directly.";
    commitChat((next) => {
      next.messages.push(
        {
          id: uid(),
          role: "user",
          text: prompt,
          contextId: context === "selected" ? selectedId : "plan",
          at: now(),
          attachmentIds,
        },
        {
          id: uid(),
          role: "assistant",
          text: reply,
          contextId: context === "selected" ? selectedId : "plan",
          at: now(),
          attachmentIds: [],
        },
      );
      if (proposal) next.proposals.push(proposal);
      next.chatDraft.prompt = "";
      next.chatDraft.attachmentIds = [];
    });
    if (proposal) {
      setFocusedProposal(proposal.id);
      onPreview(proposal.id);
      setHistory(false);
    }
  };
  const apply = (proposal: ChatProposal) => {
    try {
      const receipt = proposal.changes || proposalChanges(item, proposal) || undefined;
      const changed = applyProposal(item, proposal);
      const savedProposal = changed.proposals.find((p) => p.id === proposal.id);
      if (savedProposal) savedProposal.changes = receipt;
      store.commit({
        ...workspace,
        investigations: workspace.investigations.map((i) => (i.id === changed.id ? changed : i)),
      });
      onPreview(null);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const pending = item.proposals.filter((p) => p.status === "Pending");
  const activeProposal = pending.find((p) => p.id === focusedProposal) || pending.at(-1);
  const resolved = item.proposals.filter(
    (p) =>
      p.status !== "Pending" &&
      `${p.title} ${p.status} ${p.baseRevision}`.toLowerCase().includes(historyQuery.toLowerCase()),
  );
  const references = item.plan.sources.filter((s) => branch?.sourceIds.includes(s.id));
  return (
    <aside className="st-copilot">
      <header>
        <div>
          <MessageSquare size={15} />
          <h2>Research Copilot</h2>
        </div>
        <button
          aria-label={history ? "Back to conversation" : "Revision history"}
          aria-pressed={history}
          onClick={() => setHistory(!history)}
        >
          <History size={15} />
        </button>
      </header>
      <div className="st-copilot-context">
        <select
          aria-label="Copilot context"
          value={context}
          onChange={(e) =>
            commitChat((next) => {
              next.chatDraft.context = e.target.value as "selected" | "plan";
            })
          }
        >
          <option value="selected">Selected branch</option>
          <option value="plan">Whole research plan</option>
        </select>
        <span title={branch?.title}>
          {context === "selected"
            ? branch?.title || "Select a branch"
            : `${item.plan.branches.length} branches`}
        </span>
      </div>
      <Conversation
        key={history ? "history" : activeProposal?.id || "conversation"}
        className="st-conversation"
        initial={history || activeProposal ? false : "instant"}
        resize="instant"
      >
        <ConversationContent className="st-messages">
          {history ? (
            <>
              <h3>Revision checkpoints</h3>
              <p className="st-muted">
                Restoring creates a new revision and invalidates older proposals.
              </p>
              <input
                className="st-history-search"
                aria-label="Search revision history"
                placeholder="Find a plan change…"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
              />
              <h3>Reviewed proposals</h3>
              {resolved.map((p) => (
                <ProposalCard
                  key={p.id}
                  item={item}
                  proposal={p}
                  preview={false}
                  onPreview={() => {}}
                  apply={() => {}}
                  reject={() => {}}
                />
              ))}
              {!resolved.length && (
                <p className="st-muted">No reviewed proposals match this view.</p>
              )}
              <h3>Plan checkpoints</h3>
              <Button onClick={() => store.change(item.id, "Manual checkpoint", () => {})}>
                <Plus size={13} />
                Create checkpoint
              </Button>
              {checkpoints.map((r) => (
                <Checkpoint
                  key={r.id}
                  label={`Revision ${r.number} · ${r.label}`}
                  restore={() =>
                    store.change(item.id, `Restore revision ${r.number}`, (next) => {
                      Object.assign(next, structuredClone(r.snapshot));
                    })
                  }
                />
              ))}
              {!item.history.length && (
                <p className="st-muted">Your next plan edit will create the first checkpoint.</p>
              )}
              {!!item.history.length && !checkpoints.length && (
                <p className="st-muted">No plan changes match this search.</p>
              )}
            </>
          ) : (
            <>
              {!item.messages.length && !activeProposal && (
                <div className="st-copilot-empty">
                  <span className="st-copilot-intro-label">Selected branch</span>
                  <h3>{branch?.title || "Refine the investigation"}</h3>
                  <p>
                    {branch
                      ? branch.question || "Define a primary question to focus this branch."
                      : "Select a branch to refine its questions and validation."}
                  </p>
                  <button
                    onClick={() =>
                      setPrompt(
                        "Split this branch into enterprise and SMB research and add independent validation.",
                      )
                    }
                  >
                    <GitBranch size={15} />
                    <span>
                      Compare enterprise and SMB<small>Add two focused child branches</small>
                    </span>
                    <ChevronRight size={13} />
                  </button>
                  <button onClick={() => setPrompt("Add independent validation to this branch.")}>
                    <ShieldCheck size={15} />
                    <span>
                      {branch && branchReadiness(item, branch).requirements[3].status !== "Ready"
                        ? "Complete the validation rules"
                        : "Review independent corroboration"}
                      <small>Preview a change before applying it</small>
                    </span>
                    <ChevronRight size={13} />
                  </button>
                </div>
              )}
              {item.messages.length > 2 && (
                <details className="st-earlier-conversation">
                  <summary>
                    <History size={12} />
                    Earlier conversation · {item.messages.length - 2} messages
                    <ChevronRight size={12} />
                  </summary>
                  {item.messages.slice(0, -2).map((m) => (
                    <div key={m.id} className={`st-message ${m.role}`}>
                      <span>{m.role === "user" ? "You" : "Research Copilot"}</span>
                      <p>{m.text}</p>
                      {m.attachmentIds.length > 0 && (
                        <Sources count={m.attachmentIds.length}>
                          {m.attachmentIds.map((id) => {
                            const source = item.plan.sources.find((s) => s.id === id);
                            return source ? (
                              <SourceCard key={id} source={source} inspect={inspectSource} />
                            ) : (
                              <p key={id}>Reference no longer available</p>
                            );
                          })}
                        </Sources>
                      )}
                      <small>
                        {item.plan.branches.find((b) => b.id === m.contextId)?.title ||
                          "Research plan context"}
                      </small>
                    </div>
                  ))}
                </details>
              )}
              {!!item.messages.length && (
                <details className="st-current-conversation" open={!activeProposal}>
                  <summary>
                    <MessageSquare size={12} />
                    Latest conversation
                    <ChevronRight size={12} />
                  </summary>
                  {item.messages.slice(-2).map((m) => (
                    <div key={m.id} className={`st-message ${m.role}`}>
                      <span>{m.role === "user" ? "You" : "Research Copilot"}</span>
                      <p>{m.text}</p>
                      {m.attachmentIds.length > 0 && (
                        <Sources count={m.attachmentIds.length}>
                          {m.attachmentIds.map((id) => {
                            const source = item.plan.sources.find((s) => s.id === id);
                            return source ? (
                              <SourceCard key={id} source={source} inspect={inspectSource} />
                            ) : (
                              <p key={id}>Reference no longer available</p>
                            );
                          })}
                        </Sources>
                      )}
                      {m.contextId && (
                        <small>
                          {item.plan.branches.find((b) => b.id === m.contextId)?.title ||
                            "Research plan context"}
                        </small>
                      )}
                    </div>
                  ))}
                </details>
              )}
              {attachmentIds.length > 0 && (
                <Sources count={attachmentIds.length}>
                  {attachmentIds.map((id) => {
                    const s = item.plan.sources.find((s) => s.id === id);
                    return s ? (
                      <SourceCard key={id} source={s} inspect={inspectSource} />
                    ) : (
                      <p key={id}>Reference no longer available</p>
                    );
                  })}
                </Sources>
              )}
              {pending.length > 1 && (
                <label className="st-proposal-picker">
                  <span>Change review · {pending.length} pending</span>
                  <select
                    aria-label="Review pending proposal"
                    value={activeProposal?.id}
                    onChange={(e) => {
                      setFocusedProposal(e.target.value);
                      onPreview(null);
                    }}
                  >
                    {pending.map((p, index) => (
                      <option key={p.id} value={p.id}>
                        {index + 1}. {p.title} · r{p.baseRevision}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {activeProposal && (
                <ProposalCard
                  key={activeProposal.id}
                  item={item}
                  proposal={activeProposal}
                  preview={preview === activeProposal.id}
                  onPreview={() =>
                    onPreview(preview === activeProposal.id ? null : activeProposal.id)
                  }
                  apply={() => apply(activeProposal)}
                  reject={() => {
                    commitChat((next) => {
                      const rejected = next.proposals.find((x) => x.id === activeProposal.id)!;
                      rejected.changes ||= proposalChanges(item, activeProposal) || undefined;
                      rejected.status = "Rejected";
                    });
                    onPreview(null);
                  }}
                />
              )}
              {item.proposals.some((p) => p.status !== "Pending") && (
                <button className="st-reviewed-history" onClick={() => setHistory(true)}>
                  <Check size={13} />
                  {item.proposals.filter((p) => p.status !== "Pending").length} reviewed changes
                  <ChevronRight size={12} />
                </button>
              )}
              {references.length > 0 && (
                <details className="st-copilot-references">
                  <summary>
                    {references.length} {references.length === 1 ? "source" : "sources"} for this
                    branch
                    <ChevronRight size={12} />
                  </summary>
                  {references.map((s) => (
                    <SourceCard key={s.id} source={s} inspect={inspectSource} />
                  ))}
                </details>
              )}
            </>
          )}
        </ConversationContent>
        <ConversationScrollButton
          aria-label="Jump to latest conversation"
          className="st-jump-latest"
        />
      </Conversation>
      {error && (
        <p className="st-inline-error" role="alert">
          {error}
        </p>
      )}
      <PromptInput
        onSubmit={(e) => {
          e.preventDefault();
          try {
            send();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        <PromptInputTextarea
          aria-label="Message Research Copilot"
          value={prompt}
          placeholder={branch ? "Describe a change to this branch…" : "Select a branch to refine…"}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <div className="st-prompt-footer">
          <PromptInputAttachment
            onFiles={(files) => {
              if (!files) return;
              const ids: string[] = [];
              store.change(item.id, "Attach Copilot context", (next) => {
                for (const file of Array.from(files)) {
                  const id = uid();
                  ids.push(id);
                  next.plan.sources.push({
                    id,
                    title: file.name,
                    kind: "Document",
                    stage: "Assigned",
                    url: "",
                    type: file.type,
                    publishedAt: "",
                    retrievedAt: "",
                    freshness: "Not checked",
                    access: "User supplied",
                    excerpt: "",
                    size: file.size,
                    content: "",
                    limitations:
                      "Attachment metadata only. Live AI and document analysis are unavailable.",
                  });
                }
                next.chatDraft.attachmentIds.push(...ids);
              });
            }}
          />
          <button
            type="button"
            aria-label="Mention selected branch"
            disabled={!branch}
            onClick={() => setPrompt((p) => `${p}@${branch!.title} `)}
          >
            <AtSign size={14} />
          </button>
          <span>Local editing rules</span>
          <PromptInputSubmit disabled={!prompt.trim()} />
        </div>
      </PromptInput>
    </aside>
  );
}
