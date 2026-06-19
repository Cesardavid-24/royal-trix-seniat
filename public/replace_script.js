const fs = require('fs');
const file = 'c:/Users/Personal/Desktop/cesa/mauro/facturador.html';
const content = fs.readFileSync(file, 'utf8');

// Find the first <script> tag
const scriptIndex = content.indexOf('<script>');
if (scriptIndex !== -1) {
    const newContent = content.substring(0, scriptIndex) + '<script src="facturador.js"></script>\n</body>\n</html>';
    fs.writeFileSync(file, newContent, 'utf8');
    console.log('Successfully replaced script tag.');
} else {
    console.log('Could not find <script> tag.');
}
