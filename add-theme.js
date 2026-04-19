const fs = require('fs');
const files = fs.readdirSync('.').filter(f => f.endsWith('.html'));

files.forEach(f => {
    let cnt = fs.readFileSync(f, 'utf8');
    if (!cnt.includes('theme-switch-btn') && cnt.includes('<div class="header-actions">')) {
        cnt = cnt.replace(
            '<div class="header-actions">', 
            '<div class="header-actions">\n          <button id="theme-switch-btn" style="background:none; border:none; color:inherit; font-size:1.1rem; cursor:pointer;" title="Toggle Theme"></button>'
        );
        fs.writeFileSync(f, cnt);
        console.log('Updated ' + f);
    }
});






