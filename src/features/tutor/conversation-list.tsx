"use client";

import { Ellipsis, PencilLine, Trash2 } from "lucide-react";
import { useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { ApiResult } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import type { TutorConversation } from "@/types/domain";

import { MAX_TITLE_LENGTH } from "./schemas";

type Change = { kind: "rename" | "delete"; conversation: TutorConversation };

export function ConversationList({
  conversations,
  activeId,
  onOpen,
  onRename,
  onDelete,
}: {
  conversations: TutorConversation[];
  activeId: string | null;
  onOpen: (id: string) => void;
  onRename: (id: string, title: string) => Promise<ApiResult>;
  onDelete: (id: string) => Promise<ApiResult>;
}) {
  const [change, setChange] = useState<Change | null>(null);
  return (
    <>
      {conversations.length === 0 ? (
        <p className="px-3 py-2 text-sm leading-relaxed text-muted-foreground">
          כאן יופיעו השיחות שלך. הן נשמרות בחשבון ואפשר לחזור אליהן.
        </p>
      ) : (
        <ul className="space-y-0.5">
          {conversations.map((conversation) => {
            const isActive = conversation.id === activeId;
            return (
              <li
                key={conversation.id}
                className={cn(
                  "flex items-center rounded-md transition-colors",
                  isActive ? "bg-ai-soft" : "hover:bg-accent",
                )}
              >
                <button
                  type="button"
                  aria-current={isActive ? "true" : undefined}
                  onClick={() => onOpen(conversation.id)}
                  className={cn(
                    "h-11 min-w-0 flex-1 truncate rounded-md ps-3 text-start text-[0.9375rem]",
                    isActive && "font-semibold text-ai",
                  )}
                >
                  {conversation.title}
                </button>
                <Popover>
                  <PopoverTrigger
                    aria-label={`אפשרויות לשיחה ${conversation.title}`}
                    className="grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:text-foreground"
                  >
                    <Ellipsis className="size-[1.125rem]" aria-hidden />
                  </PopoverTrigger>
                  <PopoverContent hasClose={false} className="w-44 p-1.5">
                    <MenuItem onClick={() => setChange({ kind: "rename", conversation })}>
                      <PencilLine className="size-4" aria-hidden />
                      שינוי שם
                    </MenuItem>
                    <MenuItem
                      className="text-destructive"
                      onClick={() => setChange({ kind: "delete", conversation })}
                    >
                      <Trash2 className="size-4" aria-hidden />
                      מחיקה
                    </MenuItem>
                  </PopoverContent>
                </Popover>
              </li>
            );
          })}
        </ul>
      )}
      <Dialog open={change !== null} onOpenChange={(open) => !open && setChange(null)}>
        {change && (
          <DialogContent>
            {change.kind === "rename" ? (
              <RenameForm
                conversation={change.conversation}
                onRename={onRename}
                onClose={() => setChange(null)}
              />
            ) : (
              <DeleteQuestion
                conversation={change.conversation}
                onDelete={onDelete}
                onClose={() => setChange(null)}
              />
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

function MenuItem({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <PopoverClose asChild>
      <button
        type="button"
        className={cn(
          "flex h-11 w-full items-center gap-2.5 rounded-md px-3 text-start text-[0.9375rem] hover:bg-accent",
          className,
        )}
        {...props}
      />
    </PopoverClose>
  );
}

function RenameForm({
  conversation,
  onRename,
  onClose,
}: {
  conversation: TutorConversation;
  onRename: (id: string, title: string) => Promise<ApiResult>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(conversation.title);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        const result = await onRename(conversation.id, title.trim());
        if (result.ok) return onClose();
        setSaving(false);
        setError(result.message);
      }}
    >
      <DialogTitle>שינוי שם השיחה</DialogTitle>
      <DialogDescription className="sr-only">כתיבת שם חדש לשיחה</DialogDescription>
      <Input
        aria-label="שם השיחה"
        value={title}
        maxLength={MAX_TITLE_LENGTH}
        onChange={(event) => setTitle(event.target.value)}
      />
      {error && (
        <Notice variant="error" role="alert">
          {error}
        </Notice>
      )}
      <Button type="submit" disabled={saving || !title.trim()}>
        שמירה
      </Button>
    </form>
  );
}

function DeleteQuestion({
  conversation,
  onDelete,
  onClose,
}: {
  conversation: TutorConversation;
  onDelete: (id: string) => Promise<ApiResult>;
  onClose: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-5">
      <div>
        <DialogTitle>למחוק את השיחה?</DialogTitle>
        <DialogDescription>
          השיחה ״{conversation.title}״ תימחק ואי אפשר יהיה לשחזר אותה.
        </DialogDescription>
      </div>
      {error && (
        <Notice variant="error" role="alert">
          {error}
        </Notice>
      )}
      <div className="flex gap-2">
        <Button
          variant="destructive"
          disabled={deleting}
          onClick={async () => {
            setDeleting(true);
            const result = await onDelete(conversation.id);
            if (result.ok) return onClose();
            setDeleting(false);
            setError(result.message);
          }}
        >
          מחיקה
        </Button>
        <Button variant="secondary" onClick={onClose}>
          ביטול
        </Button>
      </div>
    </div>
  );
}
