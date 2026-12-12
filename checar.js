const fs = require('fs');
const htmlPath = '/data/data/com.termux/files/home/slides-teste/index.html';

try {
    const html = fs.readFileSync(htmlPath, 'utf8');
    console.log('=== RELATÓRIO DE QUALIDADE DO INDEX.HTML ===\n');

    // 1. IDs duplicados
    const idMatches = html.match(/id=["']([^"']+)["']/g) || [];
    const ids = {};
    const duplicates = [];
    idMatches.forEach(m => {
        const idVal = m.match(/id=["']([^"']+)["']/)[1];
        if (ids[idVal]) duplicates.push(idVal);
        ids[idVal] = true;
    });
    console.log('IDs duplicados:', duplicates.length ? `[ALERTA] ${[...new Set(duplicates)].join(', ')}` : '[OK] Nenhum.');

    // 2. Quantidade de prevBtn / nextBtn
    const prevCount = (html.match(/id=["']prevBtn["']/g) || []).length + (html.match(/class=["'][^"']*prevBtn[^"']*["']/g) || []).length;
    const nextCount = (html.match(/id=["']nextBtn["']/g) || []).length + (html.match(/class=["'][^"']*nextBtn[^"']*["']/g) || []).length;
    console.log(`\nBotões: prevBtn: ${prevCount}, nextBtn: ${nextCount}`);

    // 3. Chaves
    console.log(`\nBalanço de Chaves: ${(html.match(/\{/g) || []).length === (html.match(/\}/g) || []).length ? '[OK]' : '[ALERTA]'}`);

    // 4. Animações
    console.log('\nLista de Animações Infinitas:');
    const animationRules = html.match(/animation:[^;]+;/g) || [];
    const jsAnimations = html.match(/style\.animation\s*=\s*["']([^"']+)["']/g) || [];
    const durationRules = html.match(/animation-duration:\s*([\d\.]+)s/g) || [];

    const allAnimations = [...animationRules.map(r => r.replace('animation:', '').trim()), ...jsAnimations.map(j => j.split('=')[1].replace(/["']/g, '').trim())];

    allAnimations.forEach(rule => {
        if (rule.includes('infinite')) {
            const parts = rule.split(/\s+/);
            const duration = parts.find(p => /^\d+(\.\d+)?s$/.test(p));
            console.log(`  - ${rule} (Duração identificada: ${duration || 'não explícita'})`);
        }
    });

    console.log('\n=== FIM DO RELATÓRIO ===');
} catch (err) {
    console.error('Erro:', err.message);
}
