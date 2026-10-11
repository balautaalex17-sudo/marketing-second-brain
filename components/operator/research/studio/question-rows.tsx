"use client";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical, MessageSquare, Trash2, CircleHelp } from "lucide-react";
import type { ResearchQuestion } from "@/lib/research-studio/model";

function QuestionRow({
  question,
  index,
  total,
  change,
  move,
  remove,
}: {
  question: ResearchQuestion;
  index: number;
  total: number;
  change: (patch: Partial<ResearchQuestion>) => void;
  move: (offset: number) => void;
  remove: () => void;
}) {
  const { setNodeRef, transform, transition, attributes, listeners, isDragging } = useSortable({
    id: question.id,
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`st-question ${isDragging ? "dragging" : ""}`}
    >
      <button
        className="st-question-grip"
        aria-label={`Reorder question ${index + 1}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={14} />
      </button>
      <CircleHelp className="st-question-icon" size={15} />
      <div className="st-question-content">
        <textarea
          rows={2}
          aria-label={`Subquestion ${index + 1}`}
          value={question.text}
          placeholder="What do you need to learn?"
          onChange={(e) => change({ text: e.target.value })}
        />
        <details className="st-question-notes">
          <summary>
            <MessageSquare size={11} />
            {question.notes ? "Notes attached" : "Add notes"}
          </summary>
          <textarea
            aria-label={`Subquestion ${index + 1} notes`}
            value={question.notes}
            onChange={(e) => change({ notes: e.target.value })}
          />
        </details>
      </div>
      <div className="st-question-actions">
        <button
          aria-label={`Move question ${index + 1} up`}
          disabled={!index}
          onClick={() => move(-1)}
        >
          <ArrowUp size={13} />
        </button>
        <button
          aria-label={`Move question ${index + 1} down`}
          disabled={index === total - 1}
          onClick={() => move(1)}
        >
          <ArrowDown size={13} />
        </button>
        <button aria-label={`Delete question ${index + 1}`} onClick={remove}>
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

export function QuestionRows({
  questions,
  onChange,
}: {
  questions: ResearchQuestion[];
  onChange: (value: ResearchQuestion[]) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const reorder = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = questions.findIndex((q) => q.id === active.id),
      to = questions.findIndex((q) => q.id === over.id);
    if (from >= 0 && to >= 0) onChange(arrayMove(questions, from, to));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}>
      <SortableContext items={questions.map((q) => q.id)} strategy={verticalListSortingStrategy}>
        <div className="st-subquestions">
          {questions.map((q, index) => (
            <QuestionRow
              key={q.id}
              question={q}
              index={index}
              total={questions.length}
              change={(patch) =>
                onChange(
                  questions.map((other) => (other.id === q.id ? { ...other, ...patch } : other)),
                )
              }
              move={(offset) => onChange(arrayMove(questions, index, index + offset))}
              remove={() => onChange(questions.filter((other) => other.id !== q.id))}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
