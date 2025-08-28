const mongoose = require('mongoose');

const paperSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    maxlength: 200,
  },
  authors: {
    type: [String],
    required: true,
    validate: {
      validator: function (v) {
        return v.length >= 1 && v.length <= 5 && v.every(a => a.length <= 100);
      },
      message: 'Authors must be 1-5 strings with max 100 characters each',
    },
  },
  abstract: {
    type: String,
    required: true,
    maxlength: 1000,
  },
  publication_date: {
    type: Date,
    required: true,
  },
  journal_conference: {
    type: String,
    maxlength: 200,
  },
  keywords: {
    type: [String],
    required: true,
    validate: {
      validator: function (v) {
        return v.length >= 1 && v.length <= 5 && v.every(k => k.length <= 50);
      },
      message: 'Keywords must be 1-5 strings with max 50 characters each',
    },
  },
  uploaded_by: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  views: {
    type: Number,
    default: 0,
  },
});

// Create text index for search
paperSchema.index({
  title: 'text',
  abstract: 'text',
  keywords: 'text',
});

const Paper = mongoose.model('Paper', paperSchema);

module.exports = Paper;