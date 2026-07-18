const PORT = 3010;
const BASE_URL = `http://localhost:${PORT}`;

const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m"
};

console.log(`${colors.cyan}======================================================${colors.reset}`);
console.log(`${colors.cyan}   INICIANDO PRUEBAS DEL SISTEMA DE FACTURACIÓN       ${colors.reset}`);
console.log(`${colors.cyan}======================================================${colors.reset}\n`);

async function runTest(name, endpoint, method = 'GET', expectedStatus = 200) {
    process.stdout.write(`Prueba: ${name.padEnd(40)} `);
    try {
        const response = await fetch(`${BASE_URL}${endpoint}`, { method });
        if (response.status === expectedStatus) {
            console.log(`[ ${colors.green}ÉXITO${colors.reset} ]`);
            return true;
        } else {
            console.log(`[ ${colors.red}FALLO${colors.reset} ] (Status: ${response.status})`);
            return false;
        }
    } catch (error) {
        if (error.cause && error.cause.code === 'ECONNREFUSED') {
             console.log(`[ ${colors.red}ERROR${colors.reset} ] (Servidor Apagado)`);
        } else {
             console.log(`[ ${colors.red}ERROR${colors.reset} ] (${error.message})`);
        }
        return false;
    }
}

async function runAllTests() {
    console.log(`${colors.yellow}Asegúrate de que el servidor esté corriendo (npm run dev o npm start) antes de ejecutar estas pruebas.${colors.reset}\n`);

    let passed = 0;
    let total = 0;

    const tests = [
        { name: '1. Verificar servidor activo', endpoint: '/', method: 'GET' },
        { name: '2. Verificar estado de Base de Datos', endpoint: '/api/status', method: 'GET' },
        { name: '3. Obtener Tasa BCV', endpoint: '/api/bcv', method: 'GET' },
        { name: '4. Obtener Correlativos', endpoint: '/api/correlativos', method: 'GET' },
        { name: '5. Obtener lista de usuarios', endpoint: '/api/usuarios', method: 'GET' },
        { name: '6. Historial de Facturas', endpoint: '/api/facturas', method: 'GET' },
        { name: '7. Historial de Notas Fiscales', endpoint: '/api/notas', method: 'GET' },
        { name: '8. Historial de Guías de Envío', endpoint: '/api/guias', method: 'GET' },
        { name: '9. Libro de Ventas', endpoint: '/api/libro-ventas', method: 'GET' },
    ];

    for (const test of tests) {
        total++;
        const success = await runTest(test.name, test.endpoint, test.method);
        if (success) passed++;
    }

    console.log(`\n${colors.cyan}======================================================${colors.reset}`);
    if (passed === total) {
        console.log(`${colors.green}✅ TODAS LAS PRUEBAS PASARON CORRECTAMENTE (${passed}/${total})${colors.reset}`);
        console.log(`${colors.green}El sistema está 100% listo para la presentación.${colors.reset}`);
    } else {
        console.log(`${colors.red}❌ ALGUNAS PRUEBAS FALLARON (${passed}/${total})${colors.reset}`);
        console.log(`${colors.yellow}Por favor revisa los errores arriba. Asegúrate de que el servidor esté encendido.${colors.reset}`);
    }
    console.log(`${colors.cyan}======================================================${colors.reset}\n`);
}

runAllTests();
