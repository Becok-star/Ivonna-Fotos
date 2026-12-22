import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://iyytqmdkqkezhfmubpkm.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_RdNpC-s2rjpV3xpL1yUWiA_c_t4oob1";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const STORAGE_BUCKET = "Fotos";

const photosView = document.getElementById("fotos-view");
const betsView = document.getElementById("wetten-view");
const hatepageView = document.getElementById("hatepage-view");
const photoInput = document.getElementById("photo-input");
const photoCaption = document.getElementById("photo-caption");
const uploadButton = document.getElementById("upload-btn");
const uploadStatus = document.getElementById("upload-status");
const betForm = document.getElementById("bet-form");
const betsStatus = document.getElementById("bets-status");
const betsList = document.getElementById("bets-list");

function showView(view) {
  const showPhotos = view === "photos";
  const showBets = view === "bets";
  photosView.hidden = !showPhotos;
  betsView.hidden = !showBets;
  hatepageView.hidden = view !== "hatepage";
  document.getElementById("show-photos-btn").setAttribute(
    "aria-current",
    showPhotos ? "page" : "false",
  );
  document.getElementById("show-bets-btn").setAttribute(
    "aria-current",
    showBets ? "page" : "false",
  );
  document.getElementById("show-hatepage-btn").setAttribute(
    "aria-current",
    view === "hatepage" ? "page" : "false",
  );
}

document.getElementById("show-photos-btn").addEventListener("click", () => {
  showView("photos");
});
document.getElementById("show-bets-btn").addEventListener("click", () => {
  showView("bets");
});
document.getElementById("show-hatepage-btn").addEventListener("click", () => {
  showView("hatepage");
});

let gregorCount = 0;
document.getElementById("gregor-button").addEventListener("click", () => {
  gregorCount += 1;
  document.getElementById("gregor-counter").textContent = String(gregorCount);
});

function formatDate(date) {
  const datePart = date.toLocaleDateString("de-DE");
  const timePart = date.toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${datePart} | ${timePart}`;
}

function displayError(error) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    return error.message || error.error || JSON.stringify(error);
  }
  return String(error);
}

uploadButton.addEventListener("click", async () => {
  const file = photoInput.files[0];
  if (!file) {
    uploadStatus.textContent = "Bitte wähle zuerst ein Foto aus.";
    return;
  }

  uploadButton.disabled = true;
  uploadStatus.textContent = "Lädt hoch...";

  try {
    const safeFileName = file.name
      .normalize("NFKC")
      .replace(/[^\w.-]+/g, "_")
      .replace(/^_+|_+$/g, "");
    const filePath = `${Date.now()}_${safeFileName || "foto"}`;
    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, file);

    if (uploadError) {
      throw uploadError;
    }

    const { data: publicUrlData } = supabase.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(filePath);
    const { error: insertError } = await supabase.from("photos").insert({
      url: publicUrlData.publicUrl,
      caption: photoCaption.value.trim() || null,
      date_str: formatDate(new Date()),
    });

    if (insertError) {
      throw insertError;
    }

    uploadStatus.textContent = "Foto erfolgreich hochgeladen.";
    photoInput.value = "";
    photoCaption.value = "";
  } catch (error) {
    uploadStatus.textContent = `Upload fehlgeschlagen: ${displayError(error)}`;
  } finally {
    uploadButton.disabled = false;
  }
});

function winnerLabel(winner) {
  return winner === "open" ? "Offen" : winner;
}

async function updateBet(id, winner) {
  betsStatus.textContent = "Wette wird aktualisiert...";
  const { error } = await supabase.from("bets").update({ winner }).eq("id", id);

  if (error) {
    betsStatus.textContent = `Wette konnte nicht aktualisiert werden: ${error.message}`;
    return;
  }

  betsStatus.textContent = "";
  await loadBets();
}

async function deleteBet(id) {
  if (!window.confirm("Möchtest du diese Wette wirklich löschen?")) {
    return;
  }

  betsStatus.textContent = "Wette wird gelöscht...";
  const { error } = await supabase.from("bets").delete().eq("id", id);

  if (error) {
    betsStatus.textContent = `Wette konnte nicht gelöscht werden: ${error.message}`;
    return;
  }

  betsStatus.textContent = "";
  await loadBets();
}

async function loadBets() {
  const { data, error } = await supabase
    .from("bets")
    .select("id, title, stake, winner, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    betsStatus.textContent = `Wetten konnten nicht geladen werden: ${error.message}`;
    return;
  }

  const joshuaWins = data.filter((bet) => bet.winner === "Joshua").length;
  const ivonnaWins = data.filter((bet) => bet.winner === "Ivonna").length;
  const openBets = data.filter((bet) => bet.winner === "open");
  document.getElementById("joshua-wins").textContent = String(joshuaWins);
  document.getElementById("ivonna-wins").textContent = String(ivonnaWins);
  document.getElementById("open-bets-count").textContent = String(openBets.length);

  const openStakes = document.getElementById("open-stakes");
  openStakes.replaceChildren();
  for (const bet of openBets) {
    const item = document.createElement("li");
    item.textContent = bet.stake;
    openStakes.append(item);
  }

  betsList.replaceChildren();
  for (const bet of data) {
    const item = document.createElement("article");
    item.className = "bet-item";

    const title = document.createElement("h3");
    title.textContent = bet.title;
    item.append(title);

    const stake = document.createElement("p");
    stake.textContent = `Einsatz: ${bet.stake}`;
    item.append(stake);

    const status = document.createElement("p");
    status.textContent = `Status: ${winnerLabel(bet.winner)}`;
    item.append(status);

    if (bet.winner === "open") {
      const joshuaButton = document.createElement("button");
      joshuaButton.type = "button";
      joshuaButton.textContent = "Joshua gewinnt";
      joshuaButton.addEventListener("click", () => updateBet(bet.id, "Joshua"));
      item.append(joshuaButton);

      const ivonnaButton = document.createElement("button");
      ivonnaButton.type = "button";
      ivonnaButton.textContent = "Ivonna gewinnt";
      ivonnaButton.addEventListener("click", () => updateBet(bet.id, "Ivonna"));
      item.append(ivonnaButton);
    }

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Löschen";
    deleteButton.addEventListener("click", () => deleteBet(bet.id));
    item.append(deleteButton);

    betsList.append(item);
  }
}

betForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = document.getElementById("bet-title").value.trim();
  const stake = document.getElementById("bet-stake").value.trim();
  const winner = document.getElementById("bet-winner").value;

  if (!title || !stake) {
    betsStatus.textContent = "Bitte Wette und Einsatz ausfüllen.";
    return;
  }

  betsStatus.textContent = "Wette wird eingetragen...";
  const { error } = await supabase.from("bets").insert({ title, stake, winner });

  if (error) {
    betsStatus.textContent = `Wette konnte nicht eingetragen werden: ${error.message}`;
    return;
  }

  betsStatus.textContent = "";
  betForm.reset();
  await loadBets();
});

supabase
  .channel("bets-changes")
  .on(
    "postgres_changes",
    { event: "*", schema: "public", table: "bets" },
    () => loadBets(),
  )
  .subscribe((status) => {
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      console.warn("Wetten-Realtime-Verbindung fehlgeschlagen:", status);
    }
  });

loadBets();