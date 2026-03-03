const mongoose = require('mongoose');

const mdmEntrySchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, trim: true },
  value: { type: mongoose.Schema.Types.Mixed, required: true },
  description: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('MdmEntry', mdmEntrySchema);
