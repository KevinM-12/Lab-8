
const URL = "./my_pose_model/";

let model;
let webcam;
let ctx;
let maxPredictions;

let running = false;
let animationId = null;

let alertCount = 0;
let badPostureStart = null;
let alertRegistered = false;

const THRESHOLD = 0.80;
const ALERT_DELAY = 3000;

const startButton = document.getElementById("start-button");
const stopButton = document.getElementById("stop-button");

const canvas = document.getElementById("canvas");
const placeholder = document.getElementById("camera-placeholder");

const trafficLight = document.getElementById("traffic-light");
const statusText = document.getElementById("status-text");
const statusDescription = document.getElementById("status-description");

startButton.addEventListener("click", init);
stopButton.addEventListener("click", stop);


async function init() {
    try {
        startButton.disabled = true;
        startButton.textContent = "Cargando modelo...";

        console.log("1. Iniciando carga del modelo...");

        if (!model) {
            model = await tmPose.load(
                "./my_pose_model/model.json",
                "./my_pose_model/metadata.json"
            );

            maxPredictions = model.getTotalClasses();
            console.log("2. Modelo cargado correctamente");
        }

        console.log("3. Solicitando acceso a la cámara...");

        webcam = new tmPose.Webcam(300, 300, true);

        await webcam.setup();

        console.log("4. Cámara activada correctamente");

        await webcam.play();

        console.log("5. Cámara reproduciendo");

        const webcamContainer =
            document.getElementById("webcam-container");

        webcamContainer.innerHTML = "";
        webcamContainer.appendChild(webcam.canvas);

        ctx = canvas.getContext("2d");

        canvas.width = 300;
        canvas.height = 300;

        placeholder.style.display = "none";

        running = true;

        startButton.disabled = true;
        startButton.textContent = "Monitoreando";

        stopButton.disabled = false;

        loop();

    } catch (error) {
        console.error("ERROR DEL SISTEMA:", error);

        alert("Error al iniciar: " + error.message);

        startButton.disabled = false;
        startButton.textContent = "Iniciar monitoreo";
    }
}


async function loop() {
    if (!running) return;

    webcam.update();

    await predict();

    animationId = window.requestAnimationFrame(loop);
}

async function predict() {
    const { pose, posenetOutput } = await model.estimatePose(webcam.canvas);

    const prediction = await model.predict(posenetOutput);

    let bestPrediction = prediction[0];

    for (let i = 1; i < prediction.length; i++) {
        if (prediction[i].probability > bestPrediction.probability) {
            bestPrediction = prediction[i];
        }
    }

    drawPose(pose);

    updatePredictions(prediction, bestPrediction);
}

function drawPose(pose) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.drawImage(webcam.canvas, 0, 0);

    if (pose) {
        const minPartConfidence = 0.5;

        tmPose.drawKeypoints(
            pose.keypoints,
            minPartConfidence,
            ctx
        );

        tmPose.drawSkeleton(
            pose.keypoints,
            minPartConfidence,
            ctx
        );
    }
}

function updatePredictions(predictions, bestPrediction) {

    predictions.forEach(prediction => {
        const probability = (prediction.probability * 100).toFixed(1) + "%";

        if (prediction.className === "Postura Correcta") {
            document.getElementById("correct-value").textContent = probability;
        }

        if (prediction.className === "Mala Postura") {
            document.getElementById("bad-value").textContent = probability;
        }

        if (prediction.className === "Ausente") {
            document.getElementById("absent-value").textContent = probability;
        }
    });

    const confidence = bestPrediction.probability;
    const percentage = (confidence * 100).toFixed(1);

    document.getElementById("confidence-label").textContent =
        bestPrediction.className;

    document.getElementById("confidence-value").textContent =
        percentage + "%";

    document.getElementById("confidence-bar").style.width =
        percentage + "%";

    if (confidence < THRESHOLD) {
        setStatus(
            "yellow",
            "Resultado incierto",
            "No hay suficiente confianza para clasificar."
        );

        resetBadPostureTimer();
        return;
    }

    switch (bestPrediction.className) {

        case "Postura Correcta":
            setStatus(
                "green",
                "Postura correcta",
                "¡Excelente! Mantén esta posición."
            );

            resetBadPostureTimer();
            break;

        case "Mala Postura":
            setStatus(
                "red",
                "Mala postura",
                "Corrige tu posición para evitar molestias."
            );

            registerBadPosture();
            break;

        case "Ausente":
            setStatus(
                "yellow",
                "Usuario ausente",
                "No se detecta una persona frente a la cámara."
            );

            resetBadPostureTimer();
            break;

        default:
            setStatus(
                "yellow",
                "Estado desconocido",
                "No se reconoce la clase detectada."
            );

            resetBadPostureTimer();
    }
}

function setStatus(color, title, description) {
    trafficLight.className = "traffic-light " + color;

    statusText.textContent = title;
    statusDescription.textContent = description;
}

function registerBadPosture() {
    if (badPostureStart === null) {
        badPostureStart = Date.now();
    }

    const elapsed = Date.now() - badPostureStart;

    if (elapsed >= ALERT_DELAY && !alertRegistered) {
        alertCount++;

        document.getElementById("alert-count").textContent = alertCount;

        alertRegistered = true;
    }
}

function resetBadPostureTimer() {
    badPostureStart = null;
    alertRegistered = false;
}

function stop() {
    running = false;

    if (animationId !== null) {
        window.cancelAnimationFrame(animationId);
    }

    if (webcam) {
        webcam.stop();
    }

    const webcamContainer = document.getElementById("webcam-container");
    webcamContainer.innerHTML = "";

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    placeholder.style.display = "block";

    startButton.disabled = false;
    startButton.textContent = "Iniciar monitoreo";

    stopButton.disabled = true;

    setStatus(
        "yellow",
        "Monitoreo detenido",
        "Inicia nuevamente para analizar tu postura."
    );

    document.getElementById("confidence-label").textContent = "Sin datos";
    document.getElementById("confidence-value").textContent = "0%";
    document.getElementById("confidence-bar").style.width = "0%";

    document.getElementById("correct-value").textContent = "0%";
    document.getElementById("bad-value").textContent = "0%";
    document.getElementById("absent-value").textContent = "0%";

    resetBadPostureTimer();
}
