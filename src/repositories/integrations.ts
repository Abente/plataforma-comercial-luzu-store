import "server-only";
import { asAccess } from "./db";

export interface OutboxEvent { id: number; type: string; payload: Record<string, unknown>; created_at: Date }
export const takeEvents = (limit: number) => asAccess((tx) => tx<OutboxEvent[]>`select * from private.outbox_take(${limit})`);
export const markDelivered = (id: number) => asAccess((tx) => tx`select private.outbox_done(${id})`);
export const conversationStarted = (phone: string) => asAccess((tx) => tx`select private.conversation_started(${phone})`);
