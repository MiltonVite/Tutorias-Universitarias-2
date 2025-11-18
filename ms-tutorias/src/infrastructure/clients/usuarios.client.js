// ms-tutorias/src/infrastructure/clients/usuarios.client.js
const axios = require('axios');
const { usuariosServiceUrl } = require('../../config');

const getUsuario = async (tipo, id, correlationId) => {
    // Construimos la URL
    const url = `${usuariosServiceUrl}/${tipo}/${id}`;

    // --- LOGS DE DEPURACIÓN ---
    console.log(`[SUPER-DEBUG] Iniciando llamada a getUsuario con Correlation-ID: ${correlationId}`);
    console.log(`[SUPER-DEBUG] URL de destino: ${url}`);
    console.log(`[SUPER-DEBUG] Tipo: ${tipo}, ID: ${id}`);
    // --- FIN LOGS DE DEPURACIÓN ---

    try {
        const response = await axios.get(url, {
            headers: { 'X-Correlation-ID': correlationId }
        });
        console.log(`[SUPER-DEBUG] Éxito en la llamada a ${url}. Status: ${response.status}`);
        return response.data;
    } catch (error) {
        // --- LOGS DE ERROR DETALLADOS ---
        console.error(`[SUPER-DEBUG] FALLO en la llamada a ${url}.`);
        if (error.response) {
            // Este bloque se ejecuta si el servidor SÍ respondió, pero con un error (4xx, 5xx)
            console.error(`[SUPER-DEBUG] El servidor respondió con Status: ${error.response.status}`);
            console.error(`[SUPER-DEBUG] Data del error:`, JSON.stringify(error.response.data));
            if (error.response.status === 404) {
                return null;
            }
        } else if (error.request) {
            // Este bloque se ejecuta si la petición se hizo pero NUNCA se recibió respuesta (error de red)
            console.error('[SUPER-DEBUG] La petición fue enviada pero no se recibió respuesta. Error de red (timeout, DNS, etc).');
        } else {
            // Este bloque se ejecuta si hubo un error al configurar la petición antes de enviarla
            console.error('[SUPER-DEBUG] Error fatal al configurar la petición axios:', error.message);
        }
        console.error('[SUPER-DEBUG] Objeto de error completo de Axios:', error.code, error.message);
        // --- FIN LOGS DE ERROR DETALLADOS ---
        throw error;
    }
};

module.exports = { getUsuario };


/*

// ms-tutorias/src/infrastructure/clients/usuarios.client.js

// -------------------- IMPORTACIONES --------------------
const axios = require('axios');
const CircuitBreaker = require('opossum');            // 🟩 AGREGADO
const { usuariosServiceUrl } = require('../../config');
const { track } = require('../observability/tracking'); // 🟩 AGREGADO


// -------------------- 1. ENVOLTORIO DE AXIOS --------------------
// Esta función será la que el Circuit Breaker ejecuta.
// No modifica tu lógica original, solo la empaqueta.
const axiosCall = async (tipo, id, correlationId) => {   // 🟩 AGREGADO
    const url = `${usuariosServiceUrl}/${tipo}/${id}`;

    return axios.get(url, {
        timeout: 1500,   // 🟩 AGREGADO (timeout requerido por la misión)
        headers: { 'X-Correlation-ID': correlationId }
    });
};


// -------------------- 2. CONFIGURACIÓN DEL CIRCUIT BREAKER --------------------
const breaker = new CircuitBreaker(axiosCall, {          // 🟩 AGREGADO
    timeout: 1500,                 // Si axios tarda más → falla
    errorThresholdPercentage: 50,  // 50% de fallos → se abre
    resetTimeout: 5000             // 5s antes de volver a intentar
});


// -------------------- 3. EVENTO: CUANDO EL CIRCUITO SE ABRE --------------------
breaker.on('open', () => {                                  // 🟩 AGREGADO
    try {
        track(null, 'Circuit Breaker ABIERTO para ms-usuarios', 'ERROR');
    } catch (e) {
        console.error('[SUPER-DEBUG] Error al reportar apertura del circuito:', e);
    }
});


// -------------------- 4. FUNCIÓN PRINCIPAL --------------------
const getUsuario = async (tipo, id, correlationId) => {
    console.log(`[SUPER-DEBUG] Iniciando llamada a getUsuario con Correlation-ID: ${correlationId}`);
    console.log(`[SUPER-DEBUG] URL de destino: ${usuariosServiceUrl}/${tipo}/${id}`);
    console.log(`[SUPER-DEBUG] Tipo: ${tipo}, ID: ${id}`);

    try {
        // 🔥 AQUÍ SE EJECUTA EL CIRCUIT BREAKER
        const response = await breaker.fire(tipo, id, correlationId);   // 🟩 AGREGADO

        console.log(`[SUPER-DEBUG] Éxito en la llamada. Status: ${response.status}`);
        return response.data;

    } catch (error) {
        // Registrar el fallo al dashboard (requerido por la misión)
        try {                                                           // 🟩 AGREGADO
            track(correlationId, 'Error obteniendo datos desde ms-usuarios', 'ERROR');
        } catch (_) {}

        console.error(`[SUPER-DEBUG] FALLO en la llamada a ${usuariosServiceUrl}/${tipo}/${id}.`);

        if (error.response) {
            console.error(`[SUPER-DEBUG] El servidor respondió con Status: ${error.response.status}`);
            console.error(`[SUPER-DEBUG] Data del error:`, JSON.stringify(error.response.data));

            if (error.response.status === 404) {
                return null;
            }

        } else if (error.request) {
            console.error('[SUPER-DEBUG] La petición fue enviada pero no se recibió respuesta. Error de red.');
        } else {
            console.error('[SUPER-DEBUG] Error fatal configurando axios:', error.message);
        }

        console.error('[SUPER-DEBUG] Axios Error:', error.code, error.message);
        throw error;
    }
};


module.exports = { getUsuario };
    

*/