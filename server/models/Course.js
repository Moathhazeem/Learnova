const mongoose = require('mongoose');

const slugify = (text = '') =>
    text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');

const lessonSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        type: {
            type: String,
            enum: ['video', 'reading', 'resource', 'assignment'],
            default: 'video',
        },
        duration: { type: String, default: '5:00' },
        videoUrl: { type: String, default: '' },
        resourceUrl: { type: String, default: '' },
        content: { type: String, default: '' },
        isFreePreview: { type: Boolean, default: false },
    },
    { _id: true }
);

const sectionSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        description: { type: String, default: '' },
        lessons: [lessonSchema],
    },
    { _id: true }
);

const courseSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },
        slug: {
            type: String,
            trim: true,
            lowercase: true,
            unique: true,
            sparse: true,
        },
        subtitle: {
            type: String,
            trim: true,
            default: '',
        },
        description: {
            type: String,
            default: '',
        },
        image: {
            type: String,
            required: true,
        },
        price: {
            type: Number,
            required: true,
            min: 0,
        },
        duration: {
            type: String,
            required: true,
        },
        level: {
            type: String,
            required: true,
            default: 'Beginner',
        },
        instructorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
        },
        instructor: {
            name: {
                type: String,
                default: 'Learnova Expert',
            },
            avatar: {
                type: String,
                required: true,
            },
        },
        rating: {
            type: Number,
            default: 5,
            min: 0,
            max: 5,
        },
        reviewsCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        studentsCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        category: {
            type: String,
            default: 'General',
            trim: true,
        },
        tags: [{ type: String, trim: true }],
        whatYouWillLearn: [{ type: String, trim: true }],
        requirements: [{ type: String, trim: true }],
        sections: [sectionSchema],
        status: {
            type: String,
            enum: ['draft', 'published', 'archived'],
            default: 'published',
        },
        isPublished: {
            type: Boolean,
            default: true,
        },
    },
    { timestamps: true }
);

courseSchema.pre('validate', function () {
    if (!this.slug && this.title) {
        this.slug = `${slugify(this.title)}-${Math.random().toString(36).slice(2, 6)}`;
    }
    if (this.isModified('status')) {
        this.isPublished = this.status === 'published';
    } else if (this.isModified('isPublished')) {
        this.status = this.isPublished ? 'published' : 'draft';
    }
});

// Virtual aliases for consistent field naming
courseSchema.virtual('thumbnail')
    .get(function () { return this.image; })
    .set(function (v) { this.image = v; });

courseSchema.virtual('learningOutcomes')
    .get(function () { return this.whatYouWillLearn; })
    .set(function (v) { this.whatYouWillLearn = v; });

courseSchema.index({ category: 1, level: 1, status: 1 });
courseSchema.index({ instructorId: 1 });
courseSchema.index({ title: 'text', description: 'text', category: 'text' });

courseSchema.set('toJSON', { virtuals: true });
courseSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Course', courseSchema);
