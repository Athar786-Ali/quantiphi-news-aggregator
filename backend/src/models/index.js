import mongoose from 'mongoose';
mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);
const { Schema } = mongoose;
const articleSchema = new Schema(
  {
    _id: String,
    title: String,
    description: String,
    content: String,
    imageUrl: String,
    articleUrl: String,
    source: String,
    author: String,
    publishedAt: String,
    category: String,
    provider: String,
    contentNotice: String,
  },
  { timestamps: true, versionKey: false },
);
export const Article = mongoose.model('Article', articleSchema);
export const User = mongoose.model(
  'User',
  new Schema({ _id: String }, { timestamps: true, versionKey: false }),
);
function activitySchema() {
  const schema = new Schema(
    {
      userId: { type: String, required: true },
      articleId: { type: String, ref: 'Article', required: true },
      accessedAt: { type: Date, default: Date.now },
    },
    { versionKey: false },
  );
  schema.index({ userId: 1, articleId: 1 }, { unique: true });
  schema.index({ userId: 1, accessedAt: -1 });
  return schema;
}
export const Bookmark = mongoose.model('Bookmark', activitySchema());
export const History = mongoose.model('History', activitySchema());
export const ProviderCache = mongoose.model(
  'ProviderCache',
  new Schema(
    {
      _id: String,
      articles: [Schema.Types.Mixed],
      expiresAt: { type: Date, index: { expires: 0 } },
    },
    { versionKey: false },
  ),
);
export const ProviderBudget = mongoose.model(
  'ProviderBudget',
  new Schema(
    {
      _id: String,
      used: { type: Number, default: 0 },
    },
    { versionKey: false },
  ),
);
export function publicArticle(doc) {
  const { _id, createdAt, updatedAt, ...rest } = doc;
  return { id: _id, ...rest };
}
export async function connectDatabase(uri, options = {}) {
  mongoose.set('bufferCommands', false);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, ...options });
  await Promise.all(
    [Article, User, Bookmark, History, ProviderCache, ProviderBudget].map(async (Model) => {
      await Model.createCollection();
      await Model.createIndexes();
    }),
  );
}
