const express = require('express');
const client = require('prom-client');

const app = express();
const PORT = 3000;

app.use(express.json());
client.collectDefaultMetrics();

const systems = {
    uber: {
        name: 'Uber',
        description: 'Viajes, latencia, disponibilidad y saturacion del servicio.',
        events: 0,
        lastLatencyMs: 0,
        availability: 99.6,
        saturation: 32,
        incident: 'normal'
    },
    netflix: {
        name: 'Netflix',
        description: 'Usuarios viendo contenido, carga de videos, fallos y disponibilidad.',
        viewers: 0,
        lastLoadTimeMs: 0,
        failures: 0,
        availability: 99.8,
        incident: 'normal'
    }
};

const incidents = {
    uber: {
        type: null,
        endsAt: 0,
        startedAt: 0,
        initialValue: 0
    },
    netflix: {
        type: null,
        endsAt: 0,
        startedAt: 0,
        initialValue: 0
    }
};

const uberEventsTotal = new client.Counter({
    name: 'uber_eventos_total',
    help: 'Total de eventos generados por el sistema Uber',
    labelNames: ['tipo_evento']
});

const uberEventsTotalAlias = new client.Counter({
    name: 'uber_events_total',
    help: 'Total de eventos generados por el sistema Uber',
    labelNames: ['event_type']
});

const uberTripLatency = new client.Histogram({
    name: 'uber_latencia_viajes_segundos',
    help: 'Latencia de viajes simulados en Uber',
    buckets: [0.1, 0.25, 0.5, 1, 2, 3, 5, 8]
});

const uberTripLatencyAlias = new client.Histogram({
    name: 'uber_trip_latency_seconds',
    help: 'Latencia de viajes simulados en Uber',
    buckets: [0.1, 0.25, 0.5, 1, 2, 3, 5, 8]
});

const uberAvailability = new client.Gauge({
    name: 'uber_disponibilidad_porcentaje',
    help: 'Disponibilidad simulada de Uber en porcentaje'
});

const uberAvailabilityAlias = new client.Gauge({
    name: 'uber_availability_percent',
    help: 'Disponibilidad simulada de Uber en porcentaje'
});

const uberSaturation = new client.Gauge({
    name: 'uber_saturacion_porcentaje',
    help: 'Saturacion simulada de Uber en porcentaje'
});

const uberSaturationAlias = new client.Gauge({
    name: 'uber_saturation_percent',
    help: 'Saturacion simulada de Uber en porcentaje'
});

const netflixViewers = new client.Gauge({
    name: 'netflix_usuarios_activos',
    help: 'Cantidad simulada de usuarios viendo contenido en Netflix'
});

const netflixViewersAlias = new client.Gauge({
    name: 'netflix_active_viewers',
    help: 'Cantidad simulada de usuarios viendo contenido en Netflix'
});

const netflixLoadTime = new client.Histogram({
    name: 'netflix_tiempo_carga_segundos',
    help: 'Tiempo de carga simulado de contenido en Netflix',
    buckets: [0.1, 0.25, 0.5, 1, 2, 3, 5, 8, 10]
});

const netflixLoadTimeAlias = new client.Histogram({
    name: 'netflix_load_time_seconds',
    help: 'Tiempo de carga simulado de contenido en Netflix',
    buckets: [0.1, 0.25, 0.5, 1, 2, 3, 5, 8, 10]
});

const netflixFailuresTotal = new client.Counter({
    name: 'netflix_fallos_total',
    help: 'Total de fallos simulados en Netflix',
    labelNames: ['tipo_fallo']
});

const netflixFailuresTotalAlias = new client.Counter({
    name: 'netflix_failures_total',
    help: 'Total de fallos simulados en Netflix',
    labelNames: ['failure_type']
});

const netflixAvailability = new client.Gauge({
    name: 'netflix_disponibilidad_porcentaje',
    help: 'Disponibilidad simulada de Netflix en porcentaje'
});

const netflixAvailabilityAlias = new client.Gauge({
    name: 'netflix_availability_percent',
    help: 'Disponibilidad simulada de Netflix en porcentaje'
});

function randomBetween(min, max) {
    return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

function incrementUberEvent(type, value) {
    uberEventsTotal.inc({ tipo_evento: type }, value);
    uberEventsTotalAlias.inc({ event_type: type }, value);
}

function observeUberLatency(value) {
    uberTripLatency.observe(value);
    uberTripLatencyAlias.observe(value);
}

function setUberAvailability(value) {
    uberAvailability.set(value);
    uberAvailabilityAlias.set(value);
}

function setUberSaturation(value) {
    uberSaturation.set(value);
    uberSaturationAlias.set(value);
}

function setNetflixViewers(value) {
    netflixViewers.set(value);
    netflixViewersAlias.set(value);
}

function observeNetflixLoadTime(value) {
    netflixLoadTime.observe(value);
    netflixLoadTimeAlias.observe(value);
}

function incrementNetflixFailure(type, value) {
    netflixFailuresTotal.inc({ tipo_fallo: type }, value);
    netflixFailuresTotalAlias.inc({ failure_type: type }, value);
}

function setNetflixAvailability(value) {
    netflixAvailability.set(value);
    netflixAvailabilityAlias.set(value);
}

function hasActiveIncident(system, type) {
    return incidents[system].type === type && incidents[system].endsAt > Date.now();
}

function incidentProgress(system) {
    const incident = incidents[system];
    const duration = incident.endsAt - incident.startedAt;

    if (duration <= 0) {
        return 1;
    }

    return clamp((Date.now() - incident.startedAt) / duration, 0, 1);
}

function clearExpiredIncidents() {
    Object.keys(incidents).forEach((system) => {
        if (incidents[system].endsAt <= Date.now()) {
            incidents[system].type = null;
            incidents[system].endsAt = 0;
            incidents[system].startedAt = 0;
            incidents[system].initialValue = 0;
            systems[system].incident = 'normal';
        }
    });
}

function simulateUberTransaction() {
    clearExpiredIncidents();

    if (hasActiveIncident('uber', 'server_down')) {
        const progress = incidentProgress('uber');
        const availability = Math.round(clamp(99 - progress * 99, 0, 99));
        const saturation = Math.round(clamp(40 + progress * 60, 40, 100));
        const latencySeconds = randomBetween(6, 8);

        incrementUberEvent('Viaje solicitado', Math.floor(randomBetween(1, 4)));
        observeUberLatency(latencySeconds);
        setUberAvailability(availability);
        setUberSaturation(saturation);

        systems.uber.events += 1;
        systems.uber.lastLatencyMs = Math.round(latencySeconds * 1000);
        systems.uber.availability = availability;
        systems.uber.saturation = saturation;
        systems.uber.incident = 'Conexion perdida con el servidor';

        return systems.uber;
    }

    if (hasActiveIncident('uber', 'saturation')) {
        const latencySeconds = randomBetween(6, 8);

        incrementUberEvent('Viaje solicitado', Math.floor(randomBetween(20, 45)));
        incrementUberEvent('Conductor asignado', Math.floor(randomBetween(1, 4)));
        observeUberLatency(latencySeconds);
        setUberAvailability(93);
        setUberSaturation(98);

        systems.uber.events += 1;
        systems.uber.lastLatencyMs = Math.round(latencySeconds * 1000);
        systems.uber.availability = 93;
        systems.uber.saturation = 98;
        systems.uber.incident = 'Exceso de peticiones de viaje';

        return systems.uber;
    }

    const eventTypes = ['Viaje solicitado', 'Conductor asignado', 'Viaje iniciado', 'Viaje completado'];
    const latencySeconds = randomBetween(0.2, 4.5);
    const availability = clamp(99.9 - latencySeconds * randomBetween(0.05, 0.3), 95, 99.9);
    const saturation = clamp(latencySeconds * 18 + randomBetween(10, 35), 0, 100);

    eventTypes.forEach((eventType) => {
        incrementUberEvent(eventType, Math.floor(randomBetween(1, 5)));
    });

    observeUberLatency(latencySeconds);
    setUberAvailability(availability);
    setUberSaturation(saturation);

    systems.uber.events += eventTypes.length;
    systems.uber.lastLatencyMs = Math.round(latencySeconds * 1000);
    systems.uber.availability = Number(availability.toFixed(2));
    systems.uber.saturation = Number(saturation.toFixed(2));
    systems.uber.incident = 'normal';

    return systems.uber;
}

function simulateNetflixTransaction() {
    clearExpiredIncidents();

    if (hasActiveIncident('netflix', 'server_down')) {
        const progress = incidentProgress('netflix');
        const elapsedMs = Date.now() - incidents.netflix.startedAt;
        const dropPercent = elapsedMs < 5000
            ? 0.2
            : elapsedMs < 10000
                ? 0.47
                : elapsedMs < 15000
                    ? 0.77
                    : 1;
        const viewers = Math.round(incidents.netflix.initialValue * (1 - dropPercent));
        const loadTimeSeconds = randomBetween(7, 10);
        const availability = Math.round(clamp(99 - progress * 99, 0, 99));
        const loginFailures = Math.floor(randomBetween(10, 25) + Math.pow(progress, 3) * 240);
        const streamFailures = Math.floor(randomBetween(3, 10) + Math.pow(progress, 2) * 70);

        setNetflixViewers(viewers);
        observeNetflixLoadTime(loadTimeSeconds);
        incrementNetflixFailure('Login', loginFailures);
        incrementNetflixFailure('Servicio de video caido', streamFailures);
        setNetflixAvailability(availability);

        systems.netflix.viewers = viewers;
        systems.netflix.lastLoadTimeMs = Math.round(loadTimeSeconds * 1000);
        systems.netflix.failures += loginFailures + streamFailures;
        systems.netflix.availability = availability;
        systems.netflix.incident = 'Conexion perdida con el servidor';

        return systems.netflix;
    }

    if (hasActiveIncident('netflix', 'slow_loading')) {
        const loadTimeSeconds = randomBetween(8, 10);
        const viewers = Math.max(0, systems.netflix.viewers - Math.round(randomBetween(120, 240)));

        setNetflixViewers(viewers);
        observeNetflixLoadTime(loadTimeSeconds);
        incrementNetflixFailure('Carga lenta de video', Math.floor(randomBetween(2, 6)));
        setNetflixAvailability(92);

        systems.netflix.viewers = viewers;
        systems.netflix.lastLoadTimeMs = Math.round(loadTimeSeconds * 1000);
        systems.netflix.failures += 1;
        systems.netflix.availability = 92;
        systems.netflix.incident = 'Latencia alta con el servidor';

        return systems.netflix;
    }

    const loadTimeSeconds = randomBetween(0.3, 6.5);
    const viewerDelta = systems.netflix.viewers < 8000
        ? Math.round(randomBetween(500, 1200))
        : Math.round(randomBetween(-180, 180));
    const viewers = systems.netflix.viewers < 8000
        ? Math.min(8000, systems.netflix.viewers + viewerDelta)
        : clamp(systems.netflix.viewers + viewerDelta, 8000, 10000);
    const failed = Math.random() > 0.78;
    const availability = clamp(99.95 - loadTimeSeconds * randomBetween(0.04, 0.25) - (failed ? 0.7 : 0), 94, 99.95);

    setNetflixViewers(viewers);
    observeNetflixLoadTime(loadTimeSeconds);
    setNetflixAvailability(availability);

    if (failed) {
        const failureType = Math.random() > 0.5 ? 'Error de reproduccion' : 'Login';
        incrementNetflixFailure(failureType, 1);
        systems.netflix.failures += 1;
    }

    systems.netflix.viewers = viewers;
    systems.netflix.lastLoadTimeMs = Math.round(loadTimeSeconds * 1000);
    systems.netflix.availability = Number(availability.toFixed(2));
    systems.netflix.incident = 'normal';

    return systems.netflix;
}

function simulateSystem(system) {
    if (system === 'uber') {
        return simulateUberTransaction();
    }

    if (system === 'netflix') {
        return simulateNetflixTransaction();
    }

    throw new Error('Sistema no soportado');
}

function triggerIncident(system, type) {
    if (!incidents[system]) {
        throw new Error('Sistema no soportado');
    }

    incidents[system].type = type;
    incidents[system].startedAt = Date.now();
    const durationMs = system === 'netflix' && type === 'server_down'
        ? 25000
        : system === 'uber' && type === 'server_down'
            ? 40000
            : 20000;

    incidents[system].endsAt = Date.now() + durationMs;
    incidents[system].initialValue = system === 'netflix' ? systems.netflix.viewers : systems.uber.events;

    return simulateSystem(system);
}

setInterval(() => {
    simulateUberTransaction();
    simulateNetflixTransaction();
}, 3000);

app.use((req, res, next) => {
    console.log(`[LOG] ${req.method} ${req.url}`);
    next();
});

app.get('/', (req, res) => {
    res.type('html').send(`
<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Monitoreo Uber y Netflix</title>
    <style>
        :root {
            color-scheme: dark;
            --bg: #071013;
            --panel: #102027;
            --line: #23414d;
            --text: #f5fbff;
            --muted: #9db4be;
            --accent: #31d0aa;
            --danger: #ff6262;
        }
        * { box-sizing: border-box; }
        body {
            margin: 0;
            min-height: 100vh;
            font-family: Georgia, 'Times New Roman', serif;
            background:
                radial-gradient(circle at top left, rgba(49, 208, 170, 0.2), transparent 32rem),
                linear-gradient(135deg, #071013 0%, #0c1b20 55%, #111 100%);
            color: var(--text);
        }
        main {
            width: min(1080px, calc(100% - 32px));
            margin: 0 auto;
            padding: 56px 0;
        }
        h1 {
            margin: 0 0 12px;
            font-size: clamp(2rem, 5vw, 4.5rem);
            line-height: 0.95;
        }
        p { color: var(--muted); font-size: 1.05rem; }
        .grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
            gap: 18px;
            margin-top: 32px;
        }
        .card {
            border: 1px solid var(--line);
            border-radius: 24px;
            padding: 24px;
            background: rgba(16, 32, 39, 0.86);
            box-shadow: 0 24px 70px rgba(0, 0, 0, 0.28);
        }
        .card h2 { margin: 0 0 8px; font-size: 2rem; }
        .metric {
            display: flex;
            justify-content: space-between;
            border-bottom: 1px solid var(--line);
            padding: 12px 0;
            color: var(--muted);
        }
        .metric strong { color: var(--text); }
        button, a.button {
            display: inline-block;
            margin-top: 18px;
            margin-right: 8px;
            border: 0;
            border-radius: 999px;
            padding: 12px 18px;
            background: var(--accent);
            color: #04100d;
            font-weight: 700;
            cursor: pointer;
            text-decoration: none;
        }
        button.danger {
            background: var(--danger);
            color: #190303;
        }
        button.warning {
            background: #ffd166;
            color: #171000;
        }
        code { color: var(--accent); }
    </style>
</head>
<body>
    <main>
        <h1>Monitoreo de Uber y Netflix</h1>
        <p>Seleccione un sistema y genere transacciones. Prometheus recolecta las metricas en <code>/metrics</code> y Grafana muestra las graficas.</p>
        <section class="grid">
            <article class="card">
                <h2>Uber</h2>
                <p>${systems.uber.description}</p>
                <div class="metric">Eventos generados <strong id="uber-events">${systems.uber.events}</strong></div>
                <div class="metric">Latencia de viajes <strong id="uber-latency">${systems.uber.lastLatencyMs} ms</strong></div>
                <div class="metric">Disponibilidad <strong id="uber-availability">${systems.uber.availability}%</strong></div>
                <div class="metric">Saturacion <strong id="uber-saturation">${systems.uber.saturation}%</strong></div>
                <div class="metric">Estado <strong id="uber-incident">${systems.uber.incident}</strong></div>
                <button onclick="simulate('uber')">Generar evento Uber</button>
                <button class="warning" onclick="incident('uber', 'saturation')">Saturar Uber</button>
                <button class="danger" onclick="incident('uber', 'server_down')">Caida Uber</button>
            </article>
            <article class="card">
                <h2>Netflix</h2>
                <p>${systems.netflix.description}</p>
                <div class="metric">Usuarios viendo contenido <strong id="netflix-viewers">${systems.netflix.viewers}</strong></div>
                <div class="metric">Tiempo de carga <strong id="netflix-load">${systems.netflix.lastLoadTimeMs} ms</strong></div>
                <div class="metric">Fallos <strong id="netflix-failures">${systems.netflix.failures}</strong></div>
                <div class="metric">Disponibilidad <strong id="netflix-availability">${systems.netflix.availability}%</strong></div>
                <div class="metric">Estado <strong id="netflix-incident">${systems.netflix.incident}</strong></div>
                <button onclick="simulate('netflix')">Generar evento Netflix</button>
                <button class="warning" onclick="incident('netflix', 'slow_loading')">Carga lenta</button>
                <button class="danger" onclick="incident('netflix', 'server_down')">Caida Netflix</button>
            </article>
        </section>
    </main>
    <script>
        async function refresh() {
            const response = await fetch('/status');
            const data = await response.json();

            document.getElementById('uber-events').textContent = data.uber.events;
            document.getElementById('uber-latency').textContent = data.uber.lastLatencyMs + ' ms';
            document.getElementById('uber-availability').textContent = data.uber.availability + '%';
            document.getElementById('uber-saturation').textContent = data.uber.saturation + '%';
            document.getElementById('uber-incident').textContent = data.uber.incident;

            document.getElementById('netflix-viewers').textContent = data.netflix.viewers;
            document.getElementById('netflix-load').textContent = data.netflix.lastLoadTimeMs + ' ms';
            document.getElementById('netflix-failures').textContent = data.netflix.failures;
            document.getElementById('netflix-availability').textContent = data.netflix.availability + '%';
            document.getElementById('netflix-incident').textContent = data.netflix.incident;
        }

        async function simulate(system) {
            await fetch('/simulate/' + system, { method: 'POST' });
            await refresh();
        }

        async function incident(system, type) {
            await fetch('/incident/' + system + '/' + type, { method: 'POST' });
            await refresh();
        }

        setInterval(refresh, 3000);
        refresh();
    </script>
</body>
</html>
    `);
});

app.get('/status', (req, res) => {
    res.json(systems);
});

app.post('/simulate/:system', (req, res, next) => {
    try {
        res.json(simulateSystem(req.params.system));
    } catch (error) {
        next(error);
    }
});

app.post('/incident/:system/:type', (req, res, next) => {
    try {
        res.json(triggerIncident(req.params.system, req.params.type));
    } catch (error) {
        next(error);
    }
});

app.get('/metrics', async (req, res) => {
    res.set('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
});

app.use((err, req, res, next) => {
    console.error('[ERROR]', err.message);
    res.status(400).json({ error: err.message });
});

simulateUberTransaction();
simulateNetflixTransaction();

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor de monitoreo corriendo en puerto ${PORT}`);
});
