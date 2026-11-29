
const photoMosaic = document.getElementById("photo-mosaic");

const photos = [
    "01e6b0d5-33e3-4f88-ac0f-dcde6394ccce.jpg",
    "04d36690-1607-485c-890e-774cb6e818fb.jpg",
    "07e0129f-61ed-406f-ab33-c23576214725.jpg",
    "144d11ab-1334-4398-b820-57207b2ebf33.jpg",
    "1627d469-f41e-4af1-bfce-170880772504.jpg",
    "26228760-3a46-445a-9ff8-0d9d94176963.jpg",
    "2ccd2440-c57f-48e1-8f1c-3897143bb1d4.jpg",
    "3772f940-c0f6-4ef6-91b9-764d6b68f41f.jpg",
    "52bd594c-f57d-42c6-a764-ab61a51d597d.jpg",
    "59b197cd-ef20-46d2-8c6f-fcac86caad1b.jpg",
    "5e21df80-a11e-4cc5-a651-85324323d538.jpg",
    "62e8a0b7-0fe8-482e-8a98-7c9193fb3e89.jpg",
    "795e97f1-497d-4dea-bc30-a40d517ae3c1.jpg",
    "7c156a82-f7c2-4310-a19c-a262b64d2671.jpg",
    "800f5ed4-eda4-4506-87da-fd45283cf4da.jpg",
    "868732c2-ab7b-4708-9cfa-a64701959eab.jpg",
    "86f08a03-2215-49a8-b181-a7bd6ac7aec9.jpg",
    "878aa218-dc38-49d4-8486-5046244f95a6.jpg",
    "8b8ea300-df86-41e8-b627-0833eaef1528.jpg",
    "91b2c5cf-bac6-4fd8-8b64-5f63725c74c4.jpg",
    "a685b5ea-09aa-4128-b45f-b806cbeffb6c.jpg",
    "b65a7695-7166-4cea-8d3e-bd739faf5ecf.jpg",
    "bae1f775-a934-4c77-83e5-179b9c42cb67.jpg",
    "c7dccad3-494a-486d-8912-ed438720428d.jpg",
    "DSC00739.JPG",
    "DSC00741.JPG",
    "f27f67e0-1c42-49b6-aff8-bd3b16783177.jpg",
    "IMG-8dd4d5dce3ae1b7346bd6dcc6cf3add8-V.jpg",
    "IMG_1294.JPG",
    "IMG_1303.JPG",
    "IMG_1306.JPG",
    "IMG_1312.JPG",
    "IMG_1343.JPG",
    "IMG_20220501_141316.jpg",
    "IMG_20230929_141222.jpg",
    "P8180361.JPG",
    "P8180382.JPG",
    "P8180403.JPG",
    "viber_kép_2023-11-26_14-19-52-389.jpg"
];

const WIDTH = 1000;
const HEIGHT = 640;
const CELL = 10;

let ownerGrid = [];
let lightbox;
let lightboxImage;


// Képek betöltése
function loadPhotos() {
    return Promise.all(
        photos.map(filename => {
            return new Promise(resolve => {
                const img = new Image();

                img.onload = () => {
                    resolve({
                        filename,
                        img
                    });
                };

                img.onerror = () => {
                    console.error("Nem található kép:", filename);
                    resolve(null);
                };

                img.src = `images/${filename}`;
            });
        })
    ).then(results => results.filter(Boolean));
}


// Véletlenszerű sorrend
function shuffle(array) {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));

        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
}


// A 80-as alakzat elkészítése
function createMask() {
    const maskCanvas = document.createElement("canvas");

    maskCanvas.width = WIDTH;
    maskCanvas.height = HEIGHT;

    const ctx = maskCanvas.getContext("2d");

    ctx.fillStyle = "white";
    ctx.font = "bold 700px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.save();

    ctx.translate(WIDTH / 2, HEIGHT / 2);

    // Keskenyebb, magasabb számok
    ctx.scale(1.0, 1.2);

    ctx.fillText("80", 0  , 50);

    ctx.restore();

    return ctx.getImageData(0, 0, WIDTH, HEIGHT);
}


// A szám alakzatának pontjai
function getNumberCells(mask) {
    const cells = [];

    const columns = WIDTH / CELL;
    const rows = HEIGHT / CELL;

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {

            const x = col * CELL + CELL / 2;
            const y = row * CELL + CELL / 2;

            const index = (y * WIDTH + x) * 4;

            if (mask.data[index + 3] > 0) {
                cells.push({ row, col });
            }
        }
    }

    return cells;
}


// Egyenletesen elosztott középpontok kiválasztása
function selectSeeds(cells, count) {
    const seeds = [];

    // Első pont: a szám közepéhez legközelebbi
    const center = {
        x: WIDTH / 2 / CELL,
        y: HEIGHT / 2 / CELL
    };

    let first = cells.reduce((best, cell) => {
        const distance =
            Math.hypot(cell.col - center.x, cell.row - center.y);

        return distance < best.distance
            ? { cell, distance }
            : best;
    }, { cell: null, distance: Infinity }).cell;

    seeds.push(first);

    // A további pontokat a legtávolabbi helyekre tesszük
    while (seeds.length < count) {
        let bestCell = null;
        let bestDistance = -1;

        for (const cell of cells) {
            const minDistance = Math.min(
                ...seeds.map(seed =>
                    Math.hypot(
                        cell.col - seed.col,
                        cell.row - seed.row
                    )
                )
            );

            if (minDistance > bestDistance) {
                bestDistance = minDistance;
                bestCell = cell;
            }
        }

        if (!bestCell) break;

        seeds.push(bestCell);
    }

    return seeds;
}


// Minden rácspont hozzárendelése a legközelebbi képhez
function assignCells(cells, seeds) {
    const groups = seeds.map(() => []);

    ownerGrid = Array.from(
        { length: HEIGHT / CELL },
        () => Array(WIDTH / CELL).fill(-1)
    );

    for (const cell of cells) {
        let nearest = 0;
        let minDistance = Infinity;

        seeds.forEach((seed, index) => {
            const distance = Math.hypot(
                cell.col - seed.col,
                cell.row - seed.row
            );

            if (distance < minDistance) {
                minDistance = distance;
                nearest = index;
            }
        });

        groups[nearest].push(cell);
        ownerGrid[cell.row][cell.col] = nearest;
    }

    return groups;
}


// Kép méretezése úgy, hogy kitöltse a területet
function drawCover(ctx, img, x, y, width, height) {
    const scale = Math.max(
        width / img.width,
        height / img.height
    );

    const sw = width / scale;
    const sh = height / scale;

    const sx = (img.width - sw) / 2;
    const sy = (img.height - sh) / 2;

    ctx.drawImage(
        img,
        sx, sy, sw, sh,
        x, y, width, height
    );
}


// Fotómozaik kirajzolása
async function createPhotoMosaic() {
    const loadedPhotos = shuffle(await loadPhotos());

    if (loadedPhotos.length === 0) {
        photoMosaic.textContent = "Nem sikerült betölteni a képeket.";
        return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    const ctx = canvas.getContext("2d");

    const mask = createMask();
    const cells = getNumberCells(mask);

    const seeds = selectSeeds(
        cells,
        loadedPhotos.length
    );

    const groups = assignCells(cells, seeds);

    // Minden fotó egyszer kerül a mozaikba
    groups.forEach((group, index) => {
        if (group.length === 0) return;

        const img = loadedPhotos[index].img;

        const minCol = Math.min(...group.map(c => c.col));
        const maxCol = Math.max(...group.map(c => c.col));
        const minRow = Math.min(...group.map(c => c.row));
        const maxRow = Math.max(...group.map(c => c.row));

        ctx.save();

        // Az adott képhez tartozó terület kivágása
        ctx.beginPath();

        group.forEach(cell => {
            ctx.rect(
                cell.col * CELL,
                cell.row * CELL,
                CELL,
                CELL
            );
        });

        ctx.clip();

        drawCover(
            ctx,
            img,
            minCol * CELL,
            minRow * CELL,
            (maxCol - minCol + 1) * CELL,
            (maxRow - minRow + 1) * CELL
        );

        ctx.restore();
    });

    photoMosaic.innerHTML = "";
    photoMosaic.appendChild(canvas);

    // Kattintás alapján megkeressük a megfelelő fényképet
    canvas.addEventListener("click", event => {
        const rect = canvas.getBoundingClientRect();

        const x = Math.floor(
            ((event.clientX - rect.left) / rect.width) * WIDTH
        );

        const y = Math.floor(
            ((event.clientY - rect.top) / rect.height) * HEIGHT
        );

        const col = Math.floor(x / CELL);
        const row = Math.floor(y / CELL);

        const index = ownerGrid[row]?.[col];

        if (index !== undefined && index >= 0) {
            openLightbox(loadedPhotos[index].img.src);
        }
    });

    console.log(
        `${loadedPhotos.length} különböző kép került a 80-asba.`
    );
}


// Kép nagyítása
lightbox = document.getElementById("lightbox");
lightboxImage = document.getElementById("lightbox-image");

function openLightbox(src) {
    lightboxImage.src = src;
    lightbox.classList.add("active");
}


// Kép bezárása
document.getElementById("close-lightbox")
    .addEventListener("click", () => {
        lightbox.classList.remove("active");
    });

lightbox.addEventListener("click", event => {
    if (event.target === lightbox) {
        lightbox.classList.remove("active");
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        lightbox.classList.remove("active");
    }
});


// Háttérzene
const music = document.getElementById("background-music");
const musicButton = document.getElementById("music-button");

musicButton.addEventListener("click", async () => {
    if (music.paused) {
        try {
            await music.play();
            musicButton.textContent = "⏸ Zene szüneteltetése";
        } catch (error) {
            console.error("Zenelejátszási hiba:", error);
        }
    } else {
        music.pause();
        musicButton.textContent = "🎵 Zene indítása";
    }
});


// =====================================
// NYITÓKÉPERNYŐ ÉS IDŐZÍTÉS
// =====================================

const introScreen = document.getElementById("intro-screen");

function wait(milliseconds) {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
}

async function startWebsite() {

    // A mozaik elkészítése a háttérben,
    // miközben a bevezető még látható
    const mosaicPromise = createPhotoMosaic();

    // A bevezető legalább 4 másodpercig látható
    await Promise.all([
        mosaicPromise,
        wait(4000)
    ]);

    // Bevezető elhalványítása
    introScreen.classList.add("hide");

    // Megvárjuk az animáció végét
    await wait(1000);

    // Nyitóképernyő eltüntetése
    introScreen.style.display = "none";
}

// Weboldal indítása
startWebsite();
