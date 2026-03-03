const MdmEntry = require('../models/MdmEntry');

const defaultEntries = [
  { key: 'app.title', value: 'UNO Online', description: 'Application title' },
  { key: 'app.version', value: '1.0.0', description: 'Application version' },
  { key: 'game.maxPlayers', value: 2, description: 'Maximum players per game' },
  { key: 'game.cardsPerPlayer', value: 7, description: 'Initial cards dealt per player' },
  { key: 'rules.simple', value: { name: 'Simple Mode', description: 'Standard UNO rules with full deck' }, description: 'Simple rules mode config' },
  { key: 'rules.advanced', value: { name: 'Advanced Mode', description: 'Smaller deck, 50% bonus cards' }, description: 'Advanced rules mode config' },
];

async function seedMdm() {
  for (const entry of defaultEntries) {
    const existing = await MdmEntry.findOne({ key: entry.key });
    if (!existing) {
      await MdmEntry.create(entry);
      console.log(`[mdm] Seeded entry: ${entry.key}`);
    }
  }
}

module.exports = { seedMdm };
