// src/api/middlewares/errorHandler.js

const errorHandler = (err, req, res, next) => {
    console.error(`[ERROR] ${new Date().toISOString()}: ${err.message}`);

    const statusCode = err.statusCode || 500;

    const mapearErrores = {
        '23505': {
            statusCode: 409,
            message: 'El horario ya fue reservado por otro estudiante (conflicto de disponibilidad).'
        }
    };

    const statusCodeMapeado = mapearErrores[err.code]?.statusCode;
    const messageMapeado = mapearErrores[err.code]?.message;

    const finalStatusCode = statusCodeMapeado || statusCode;
    const finalMessage = messageMapeado || err.message;


    res.status(finalStatusCode).json({  
        error: {
            message: finalMessage,
            statusCode: finalStatusCode
        }
    });
};

module.exports = errorHandler;