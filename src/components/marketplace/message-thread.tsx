import { formatDateTime } from "@/lib/money";
import { ActionForm } from "@/components/forms/action-form";
import { sendMessageAction } from "@/app/actions/gigs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: Date;
}

export function MessageThread({ gigId, messages, viewerId }: { gigId: string; messages: Message[]; viewerId: string }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex max-h-80 flex-col gap-3 overflow-y-auto rounded-md border border-line bg-surface/50 p-3">
        {messages.length === 0 ? <p className="text-sm text-muted">No messages yet. Keep deal details here.</p> : null}
        {messages.map((message) => (
          <div key={message.id} className={message.senderId === viewerId ? "self-end" : "self-start"}>
            <div className="max-w-md rounded-md border border-line bg-white px-3 py-2">
              <div className="flex items-center justify-between gap-4 text-xs text-muted">
                <span className="font-medium text-ink">{message.senderName}</span>
                <span className="tnum">{formatDateTime(message.createdAt)}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{message.body}</p>
            </div>
          </div>
        ))}
      </div>
      <ActionForm action={sendMessageAction} resetOnSuccess>
        <input type="hidden" name="gigId" value={gigId} />
        <Label htmlFor={`message-${gigId}`}>Add a message</Label>
        <Textarea id={`message-${gigId}`} name="message" required maxLength={2000} rows={2} />
      </ActionForm>
    </div>
  );
}
