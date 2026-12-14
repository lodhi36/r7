const babel = require('@babel/parser');
const fs = require('fs');

const content = fs.readFileSync('src/screens/LiveTrackingScreen.tsx', 'utf8');
try {
  babel.parse(content, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
  console.log('SUCCESS');
} catch (e) {
  console.log('Error:', e.message);
  console.log('Location:', e.loc);
  const lines = content.split('\n');
  for (let i = Math.max(0, e.loc.line - 10); i < Math.min(lines.length, e.loc.line + 10); i++) {
    console.log(`${i + 1}: ${lines[i]}`);
  }
}
