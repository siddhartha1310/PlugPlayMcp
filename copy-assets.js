const fs = require('fs');
const path = require('path');

// Copy migrations
const srcDir = path.join(__dirname, 'src', 'db', 'migrations');
const destDir = path.join(__dirname, 'dist', 'db', 'migrations');

console.log(`Copying migrations from ${srcDir} to ${destDir}`);

if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
}

if (fs.existsSync(srcDir)) {
    const files = fs.readdirSync(srcDir);
    files.forEach(file => {
        if (file.endsWith('.sql')) {
            fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
            console.log(`Copied ${file}`);
        }
    });
} else {
    console.warn(`Source directory ${srcDir} does not exist!`);
}

// Copy public directory
const publicSrc = path.join(__dirname, 'public');
const publicDest = path.join(__dirname, 'dist', 'public');

console.log(`Copying public files from ${publicSrc} to ${publicDest}`);

function copyRecursiveSync(src, dest) {
    if (fs.existsSync(src)) {
        if (!fs.existsSync(dest)) {
            fs.mkdirSync(dest, { recursive: true });
        }
        const entries = fs.readdirSync(src, { withFileTypes: true });
        for (let entry of entries) {
            const srcPath = path.join(src, entry.name);
            const destPath = path.join(dest, entry.name);
            if (entry.isDirectory()) {
                copyRecursiveSync(srcPath, destPath);
            } else {
                fs.copyFileSync(srcPath, destPath);
                console.log(`Copied ${entry.name}`);
            }
        }
    }
}

copyRecursiveSync(publicSrc, publicDest);
