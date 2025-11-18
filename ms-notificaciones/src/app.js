// ms-notificaciones/src/app.js
const express = require('express');
const config = require('./config');
const notificacionesRouter = require('./api/routes/notificaciones.routes');
const errorHandler = require('./api/middlewares/errorHandler'); // Reutilizamos el mismo middleware
const correlationIdMiddleware = require('./api/middlewares/correlationId.middleware.js');
const amqp = require('amqplib');
const notificacionService = require('./domain/services/notificacion.service'); //  Importar el servicio de notificaciones
const messageProducer = require('./infrastructure/messaging/message.producer'); // <-- IMPORTAR PRODUCTOR

const PORT = process.env.PORT || 3003;

const app = express();
app.use(express.json());
app.use(correlationIdMiddleware); // Middleware para manejar el Correlation ID
app.use('/notificaciones', notificacionesRouter);

// Mantenemos la API (quizás para futuras rutas /status)
// const notificacionesRouter = require('./api/routes/notificaciones.routes');
// app.use('/notificaciones', notificacionesRouter); // <-- Comentamos esto, ya no recibimos POSTs
app.use(errorHandler);

// --- Lógica del Consumidor de RabbitMQ ---
const startConsumer = async () => {
    let connection;
    try {
        connection = await amqp.connect(config.rabbitmqUrl);
        const channel = await connection.createChannel();

        const notificaciones_dlx = 'notificaciones_dlx';
        const cola_notificaciones_dlq = 'notificaciones_dlq';
        const queueName = 'notificaciones_email_queue';

        // Declarar exchange dead-letter y la DLQ
        await channel.assertExchange(notificaciones_dlx, 'direct', { durable: true });
        await channel.assertQueue(cola_notificaciones_dlq, { durable: true });
        // Hacemos bind usando la misma routing key que usaremos en la cola principal
        await channel.bindQueue(cola_notificaciones_dlq, notificaciones_dlx, queueName);

        // Declarar la cola principal con los argumentos DLX correctos
        await channel.assertQueue(queueName, {
            durable: true,
            arguments: {
                'x-dead-letter-exchange': notificaciones_dlx,
                'x-dead-letter-routing-key': queueName
            }
        });

        // prefetch(1) asegura que el worker solo tome 1 mensaje a la vez.
        channel.prefetch(1);

        console.log(`[MS_Notificaciones] Esperando mensajes en la cola: ${queueName}`);

        channel.consume(queueName, async (msg) => {
            if (msg === null) return;

            let payload;
            try {
                // 1. Parsear el mensaje
                payload = JSON.parse(msg.content.toString());
                console.log(`[MS_Notificaciones] Mensaje recibido de RabbitMQ:`, JSON.stringify(payload));

                // 2. Procesar el mensaje usando nuestro servicio
                await notificacionService.enviarEmailNotificacion(payload);

                // 3. Confirmar (ack) que el mensaje fue procesado exitosamente
                channel.ack(msg);
                console.log(`[MS_Notificaciones] Mensaje procesado y confirmado (ack).`);

            } catch (error) {
                // Mensaje malformado o error procesando -> enviarlo a DLQ (nack sin requeue)
                console.error(`[MS_Notificaciones] Error al procesar mensaje: ${error.message}`, error);
                channel.nack(msg, false, false); // requeue = false -> irá al DLX configurado
                console.log(`[MS_Notificaciones] Mensaje rechazado (nack) y enviado a DLQ (si DLX configurado).`);
            }
        }, {
            noAck: false // Requerimos confirmación manual (ack/nack)
        });

    } catch (error) {
        console.error('[MS_Notificaciones] Error al conectar/consumir de RabbitMQ:', error.message);
        if (connection) {
            try { await connection.close(); } catch (e) { /* ignore */ }
        }
        setTimeout(startConsumer, 5000); // Reintentar conexión en 5 segundos
    }
};

// app.listen(PORT, () => {
//     console.log(`MS_Notificaciones escuchando en el puerto ${PORT}`);
// });

// Iniciar el servidor y el consumidor de RabbitMQ
app.listen(config.port, () => {
    console.log(`MS_Notificaciones (API) escuchando en el puerto ${config.port}`);
    startConsumer();
    messageProducer.connect(); // <-- INICIAR CONEXIÓN DEL PRODUCTOR
});