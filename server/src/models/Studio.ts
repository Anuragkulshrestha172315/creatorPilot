import { Schema, model } from 'mongoose';

export const owner = { type: Schema.Types.ObjectId, required: true, ref: 'User' } as const;
export const source = new Schema(
  {
    type: { type: String, required: true },
    id: { type: String, required: true },
    videoId: { type: String, required: true },
    text: { type: String, required: true },
  },
  { _id: false },
);
const idea = new Schema(
  {
    userId: owner,
    title: String,
    need: String,
    angle: String,
    evidence: [source],
    hypothesis: Boolean,
    rank: Number,
    count: Number,
    coverage: String,
    state: { type: String, default: 'new' },
    sourceHash: String,
    expiresAt: Date,
  },
  { timestamps: true },
);
idea.index({ userId: 1, createdAt: -1 });
idea.index({ userId: 1, sourceHash: 1, rank: 1 }, { unique: true });
export const Idea = model('Idea', idea);

const style = new Schema(
  {
    userId: owner,
    fields: { type: Map, of: String },
    sourceVideoIds: [String],
    expiresAt: Date,
    sourceHash: String,
  },
  { timestamps: true },
);
style.index({ userId: 1 }, { unique: true });
export const Style = model('StyleProfile', style);
const script = new Schema(
  {
    userId: owner,
    ideaId: Schema.Types.ObjectId,
    title: String,
    content: String,
    brief: { type: Map, of: String },
    kit: { type: Map, of: String },
    duration: String,
    sourceScriptId: Schema.Types.ObjectId,
    evidence: [source],
    expiresAt: Date,
    status: { type: String, default: 'draft' },
    sourceHash: String,
  },
  { timestamps: true },
);
script.index({ userId: 1, updatedAt: -1 });
script.index({ userId: 1, sourceHash: 1 }, { unique: true });
export const Script = model('Script', script);
const task = new Schema(
  {
    userId: owner,
    feature: String,
    input: Schema.Types.Mixed,
    result: Schema.Types.Mixed,
    status: { type: String, default: 'queued' },
    message: String,
    expiresAt: Date,
  },
  { timestamps: true },
);
task.index({ userId: 1, createdAt: -1 });
task.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Task = model('StudioTask', task);
const revision = new Schema(
  { userId: owner, scriptId: Schema.Types.ObjectId, content: String, expiresAt: Date },
  { timestamps: true },
);
revision.index({ userId: 1, scriptId: 1, createdAt: -1 });
export const Revision = model('ScriptRevision', revision);
const thread = new Schema({ userId: owner, title: String }, { timestamps: true });
thread.index({ userId: 1, createdAt: -1 });
export const Thread = model('ChatThread', thread);
const message = new Schema(
  {
    userId: owner,
    threadId: Schema.Types.ObjectId,
    role: String,
    text: String,
    sources: [source],
    expiresAt: Date,
  },
  { timestamps: true },
);
message.index({ userId: 1, threadId: 1, createdAt: -1 });
export const Message = model('ChatMessage', message);
