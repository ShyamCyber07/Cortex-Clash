const fs = require('fs');
const path = require('path');

const routesDir = path.join(process.cwd(), 'server', 'routes');
const files = fs.readdirSync(routesDir).filter(f => f.endsWith('.js'));

for (const file of files) {
    const filePath = path.join(routesDir, file);
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    
    
    
    content = content.replace(/async\s*\(\s*req\s*,\s*res\s*\)/g, 'async (req, res, next)');

    
    
    
    content = content.replace(/catch\s*\(\s*([a-zA-Z0-9_]+)\s*\)\s*\{([\s\S]*?)\n\s*\}/g, (match, errVar, body) => {
        
        if (body.trim() === `next(${errVar});`) {
            return match;
        }
        
        
        
        
        
        
        
        let logs = [];
        const lines = body.split('\n');
        for (const line of lines) {
            if (line.includes('console.error') || line.includes('console.log') || line.includes('console.warn')) {
                logs.push(line);
            }
        }

        let result = `catch (${errVar}) {\n`;
        for (const log of logs) {
            result += `${log}\n`;
        }
        result += `        next(${errVar});\n    }`;
        return result;
    });

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log('Updated ' + file);
    }
}
console.log('Done Routes');
