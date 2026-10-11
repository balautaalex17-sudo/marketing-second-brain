"use client";

import { useEffect, useRef, useState } from "react";
import { MentionPlugin } from "@platejs/mention/react";
import {
  Plate,
  PlateContent,
  PlateElement,
  ParagraphPlugin,
  usePlateEditor,
  useFocused,
  useSelected,
  type PlateElementProps,
} from "platejs/react";
import {
  BoldPlugin,
  ItalicPlugin,
  UnderlinePlugin,
  H2Plugin,
  H3Plugin,
  BlockquotePlugin,
} from "@platejs/basic-nodes/react";
import type { Value } from "platejs";
import {
  AtSign,
  Bold,
  ChevronDown,
  Heading2,
  Italic,
  Plus,
  Quote,
  Underline,
  ArrowUpRight,
} from "lucide-react";
import { Popover } from "radix-ui";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { briefObjective, type ResearchBrief } from "@/lib/research-studio/model";
import {
  blockText,
  researchSections,
  sectionKey,
  type ResearchSectionKey,
} from "@/lib/research-studio/brief";
import { useStudio } from "./context";
import { BriefContext } from "./brief-context";
import { BriefActions } from "./brief-actions";

const Heading = (props: PlateElementProps) => <PlateElement as="h2" {...props} />;
const Subheading = (props: PlateElementProps) => <PlateElement as="h3" {...props} />;
const Blockquote = (props: PlateElementProps) => <PlateElement as="blockquote" {...props} />;
// The schema and Plate can order identical node properties differently.
const documentKey = (value: unknown) =>
  JSON.stringify(value, (_key, node) =>
    node && typeof node === "object" && !Array.isArray(node)
      ? Object.fromEntries(Object.entries(node).sort(([a], [b]) => a.localeCompare(b)))
      : node,
  );
function Paragraph(props: PlateElementProps) {
  const section = researchSections.find((section) => section.key === props.element.sectionKey);
  return (
    <PlateElement
      as="p"
      {...props}
      data-empty={!blockText(props.element as ResearchBrief["document"][number]) || undefined}
      data-placeholder={section?.placeholder}
    />
  );
}
function Mention(props: PlateElementProps) {
  const { item, workspace, store } = useStudio();
  const selected = useSelected(),
    focused = useFocused();
  const id = String(props.element.key || "");
  const research = workspace.investigations.find((i) => i.id === id);
  const source = item?.plan.sources.find((s) => s.id === id);
  const title = research?.brief.title || source?.title || String(props.element.value);
  const available = !!research || !!source;
  const open = () => {
    if (!available) return;
    const next = new URLSearchParams({
      id: research?.id || item!.id,
      view: research ? "Brief" : "Sources",
    });
    if (source && !research) next.set("source", source.id);
    window.history.replaceState(null, "", `/preview/research/studio?${next}`);
    if (research) store.select(research.id);
  };
  return (
    <PlateElement
      as="span"
      {...props}
      className="rb-mention"
      data-selected={(selected && focused) || undefined}
    >
      <span contentEditable={false}>
        {available ? (
          <button
            type="button"
            aria-label={`Open referenced ${research ? "research" : "source"} ${title}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={open}
          >
            @{title}
          </button>
        ) : (
          <span className="rb-unavailable-mention" title="This saved reference is unavailable">
            @{title}
          </span>
        )}
      </span>
      {props.children}
    </PlateElement>
  );
}

export default function BriefEditor({
  onOpenSource,
  onOpenResearch,
  onOpenPlan,
}: {
  onOpenSource: (id: string) => void;
  onOpenResearch: (id: string) => void;
  onOpenPlan: () => void;
}) {
  const { item, store, workspace } = useStudio();
  const [palette, setPalette] = useState<"slash" | "mention" | null>(null);
  const [query, setQuery] = useState("");
  const [floating, setFloating] = useState<{ left: number; top: number } | null>(null);
  const [anchor, setAnchor] = useState({ left: 0, top: 44 });
  const [marks, setMarks] = useState<Record<string, unknown>>({});
  const restoring = useRef(false),
    wrap = useRef<HTMLDivElement>(null),
    toolbar = useRef<HTMLDivElement>(null);
  const editor = usePlateEditor({
    plugins: [
      ParagraphPlugin.withComponent(Paragraph),
      BoldPlugin,
      ItalicPlugin,
      UnderlinePlugin,
      H2Plugin.withComponent(Heading),
      H3Plugin.withComponent(Subheading),
      BlockquotePlugin.withComponent(Blockquote),
      MentionPlugin.withComponent(Mention),
    ],
    value: item?.brief.document as Value,
  });
  const selection = useRef<typeof editor.selection>(null);
  const commandSelection = useRef<typeof editor.selection>(null);
  const currentDocument = item?.brief.document;
  useEffect(() => {
    if (currentDocument && documentKey(editor.children) !== documentKey(currentDocument)) {
      restoring.current = true;
      editor.tf.setValue(structuredClone(currentDocument) as Value);
    }
  }, [currentDocument, editor]);
  if (!item) return null;

  const position = () => {
    const range = window.getSelection();
    const rect = range?.rangeCount ? range.getRangeAt(0).getBoundingClientRect() : null;
    const container = wrap.current?.getBoundingClientRect();
    const inside = !!range?.anchorNode && !!wrap.current?.contains(range.anchorNode);
    return rect && container && inside && rect.height
      ? {
          left: Math.max(0, Math.min(container.width - 310, rect.left - container.left)),
          top: Math.max(40, rect.bottom - container.top + 5),
        }
      : { left: 0, top: 44 };
  };
  const openPalette = (kind: "slash" | "mention") => {
    if (editor.selection) selection.current = structuredClone(editor.selection);
    commandSelection.current = selection.current ? structuredClone(selection.current) : null;
    setAnchor(position());
    setQuery("");
    setPalette(kind);
  };
  const restoreSelection = () => {
    if (commandSelection.current) editor.tf.select(commandSelection.current);
    else editor.tf.select(editor.api.end([]));
  };
  const finishCommand = () => {
    commandSelection.current = editor.selection ? structuredClone(editor.selection) : null;
    store.change(item.id, "Structure research brief", (next) => {
      next.brief.document = structuredClone(editor.children) as typeof next.brief.document;
      next.brief.objective = briefObjective(next.brief.document);
    });
    setPalette(null);
  };
  const section = (key: ResearchSectionKey) => {
    restoreSelection();
    const document = editor.children as ResearchBrief["document"];
    const existing = document.findIndex((block) => sectionKey(block) === key);
    if (existing >= 0) {
      const at = Math.min(existing + 1, document.length - 1);
      if (at === existing)
        editor.tf.insertNodes(
          { type: "p", sectionKey: key, children: [{ text: "" }] },
          { at: [existing + 1] },
        );
      editor.tf.select(editor.api.end([existing + 1]));
      finishCommand();
      return;
    }
    const definition = researchSections.find((s) => s.key === key)!;
    if (
      key === "objective" &&
      document.some((block) => !/^h[1-3]$/.test(block.type) && blockText(block).trim())
    ) {
      editor.tf.insertNodes(
        { type: "h2", sectionKey: key, children: [{ text: definition.title }] },
        { at: [0] },
      );
      editor.tf.select(editor.api.end([1]));
      finishCommand();
      return;
    }
    const current = editor.api.block();
    const empty =
      current &&
      current[0].type === "p" &&
      !blockText(current[0] as ResearchBrief["document"][number]).trim();
    const index = current ? current[1][0] + (empty ? 0 : 1) : document.length;
    if (empty) editor.tf.removeNodes({ at: [index] });
    editor.tf.insertNodes(
      [
        { type: "h2", sectionKey: key, children: [{ text: definition.title }] },
        { type: "p", sectionKey: key, children: [{ text: "" }] },
      ],
      { at: [index], select: true },
    );
    editor.tf.select(editor.api.end([index + 1]));
    finishCommand();
  };
  const mention = (id: string, title: string) => {
    restoreSelection();
    editor.tf.insertNodes({ type: "mention", value: title, key: id, children: [{ text: "" }] });
    editor.tf.insertText(" ");
    store.change(item.id, "Reference saved research", (next) => {
      next.brief.document = structuredClone(editor.children) as typeof next.brief.document;
      next.brief.objective = briefObjective(next.brief.document);
      next.brief.referenceIds = [...new Set([...next.brief.referenceIds, id])];
    });
    finishCommand();
  };
  const referenced = [
    ...workspace.investigations
      .filter((i) => i.id !== item.id)
      .map((i) => ({ id: i.id, title: i.brief.title, type: "Saved investigation" })),
    ...item.plan.sources
      .filter((s) => !workspace.investigations.some((i) => i.id === s.id))
      .map((s) => ({
        id: s.id,
        title: s.title,
        type: s.kind === "Document" ? "Attached document" : "Source reference",
      })),
  ];
  const words =
    currentDocument?.map(blockText).join(" ").trim().split(/\s+/).filter(Boolean).length || 0;
  return (
    <div className="rb-document st-document-wrap" ref={wrap}>
      <Plate
        editor={editor}
        onValueChange={({ value }) => {
          if (restoring.current) {
            restoring.current = false;
            return;
          }
          const saved = store.getSnapshot().workspace.investigations.find((i) => i.id === item.id)
            ?.brief.document;
          if (documentKey(value) === documentKey(saved)) return;
          store.change(item.id, "Edit research brief", (next) => {
            next.brief.document = value as typeof next.brief.document;
            next.brief.objective = briefObjective(next.brief.document);
          });
        }}
        onSelectionChange={() => {
          if (editor.selection) selection.current = structuredClone(editor.selection);
          const range = window.getSelection();
          const bounds = range?.rangeCount ? range.getRangeAt(0).getBoundingClientRect() : null;
          const container = wrap.current?.getBoundingClientRect();
          setFloating(
            editor.api.isExpanded() && bounds && container
              ? {
                  left: Math.max(0, Math.min(container.width - 205, bounds.left - container.left)),
                  top:
                    bounds.top - container.top >= 84
                      ? bounds.top - container.top - 44
                      : bounds.bottom - container.top + 8,
                }
              : null,
          );
          setMarks(editor.api.marks() || {});
        }}
      >
        <header className="rb-document-heading">
          <h2>Research brief</h2>
          <button
            className="rb-text-button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => openPalette("slash")}
            aria-label="Insert research section"
          >
            <Plus size={14} />
            Add section
            <ChevronDown size={12} />
          </button>
        </header>
        {floating && (
          <div
            className="rb-formatting"
            ref={toolbar}
            style={floating}
            role="toolbar"
            aria-label="Selection formatting"
          >
            {[
              { key: "bold", label: "Bold", Icon: Bold },
              { key: "italic", label: "Italic", Icon: Italic },
              { key: "underline", label: "Underline", Icon: Underline },
            ].map(({ key, label, Icon }) => (
              <button
                key={key}
                aria-label={`${label} selected text`}
                aria-pressed={!!marks[key]}
                title={label}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  editor.tf.toggleMark(key);
                  setMarks(editor.api.marks() || {});
                }}
              >
                <Icon size={15} />
              </button>
            ))}
            <span />
            <button
              aria-label="Format selection as heading"
              title="Heading"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor.tf.setNodes({ type: "h2" })}
            >
              <Heading2 size={16} />
            </button>
            <button
              aria-label="Format selection as quotation"
              title="Quotation"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor.tf.setNodes({ type: "blockquote" })}
            >
              <Quote size={15} />
            </button>
          </div>
        )}
        <Popover.Root
          open={!!palette}
          onOpenChange={(open) => {
            if (!open) setPalette(null);
          }}
        >
          <Popover.Anchor asChild>
            <span className="rb-command-anchor" style={anchor} aria-hidden="true" />
          </Popover.Anchor>
          <Popover.Portal>
            <Popover.Content
              className="rb-picker"
              side="bottom"
              align="start"
              sideOffset={4}
              collisionPadding={16}
              aria-label={palette === "slash" ? "Research sections" : "Saved research references"}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                editor.tf.focus({ at: commandSelection.current || editor.api.end([]) });
              }}
            >
              <Command
                label={
                  palette === "slash"
                    ? "Search research sections"
                    : "Search saved research references"
                }
              >
                <CommandInput
                  aria-label={
                    palette === "slash"
                      ? "Search research sections"
                      : "Search saved research references"
                  }
                  placeholder={
                    palette === "slash" ? "Find a section…" : "Search research and sources…"
                  }
                  value={query}
                  onValueChange={setQuery}
                />
                <CommandList>
                  <CommandEmpty>
                    {palette === "slash"
                      ? "No matching section."
                      : "No saved research matches. Attach a source or save another brief."}
                  </CommandEmpty>
                  {palette === "slash" ? (
                    <CommandGroup>
                      {researchSections.map((definition) => (
                        <CommandItem
                          key={definition.key}
                          value={definition.title}
                          onSelect={() => section(definition.key)}
                        >
                          <Plus size={14} />
                          <div>
                            <strong>{definition.title}</strong>
                            <small>{definition.description}</small>
                          </div>
                          {currentDocument?.some(
                            (block) => sectionKey(block) === definition.key,
                          ) && <span>Go to</span>}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  ) : (
                    <CommandGroup>
                      {referenced.map((reference) => (
                        <CommandItem
                          key={reference.id}
                          value={`${reference.title} ${reference.type}`}
                          onSelect={() => mention(reference.id, reference.title)}
                        >
                          <AtSign size={14} />
                          <div>
                            <strong>{reference.title}</strong>
                            <small>{reference.type}</small>
                          </div>
                          <ArrowUpRight size={12} />
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )}
                </CommandList>
                <p className="rb-picker-help">↑ ↓ to choose · Enter to insert · Esc to return</p>
              </Command>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <PlateContent
          role="textbox"
          aria-multiline="true"
          aria-label="Research brief document"
          className="st-plate-content rb-editor"
          placeholder="What do you need to learn, and what decision will it inform?"
          onKeyDown={(event) => {
            const point = editor.selection?.anchor;
            const before = point ? editor.api.before(point) : undefined;
            const previous =
              point && before ? editor.api.string({ anchor: before, focus: point }) : "";
            if (
              (event.key === "/" || event.key === "@") &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.altKey &&
              !event.nativeEvent.isComposing &&
              (!previous || /\s/.test(previous))
            ) {
              event.preventDefault();
              openPalette(event.key === "/" ? "slash" : "mention");
              return true;
            }
            if (event.altKey && event.key === "F10" && floating) {
              event.preventDefault();
              toolbar.current?.querySelector<HTMLButtonElement>("button")?.focus();
              return true;
            }
          }}
        />
        <footer className="rb-document-hints">
          <span>Select text to format</span>
          <span>
            <kbd>/</kbd>Sections <kbd>@</kbd>References
          </span>
          <span>
            {words} {words === 1 ? "word" : "words"}
          </span>
        </footer>
      </Plate>
      <BriefActions onOpenPlan={onOpenPlan}>
        <BriefContext
          onReference={() => openPalette("mention")}
          onOpenSource={onOpenSource}
          onOpenResearch={onOpenResearch}
        />
      </BriefActions>
    </div>
  );
}
