const fs = require('fs');
const filePath = 'c:\\Users\\Kamali\\Desktop\\outdid\\OutraceVTS\\Admin_branch\\outrace\\src\\pages\\Tracking.jsx';

let content = fs.readFileSync(filePath, 'utf8');
const lines = content.split('\n');

// Line 2604 (1-indexed) is index 2603
if (lines[2603].includes('.popup-header-v {')) {
    lines[2603] = '         .popup-header-v { color: white !important; font-weight: 800; ';
    fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
    console.log('Fixed line 2604');
} else {
    // Search by text if line index shifted
    let found = false;
    for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('.popup-header-v {')) {
            lines[i] = '         .popup-header-v { color: white !important; font-weight: 800; ' + lines[i].split('{')[1];
            fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
            console.log('Fixed via search at line ' + (i+1));
            found = true;
            break;
        }
    }
    if (!found) console.log('Could not find selector');
}
