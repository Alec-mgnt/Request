// ------------- IMPORTS -------------
const express = require('express');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

const app = express();
const PORT = 1337;
const ADMIN_PASSWORD = 'supersecret'; // A changer

// ------------ MIDDLEWARES ------------
app.use(express.static(path.join(__dirname, 'public'))); // CSS, JS, images
app.use(express.json());      // pour POST JSON
app.use(express.urlencoded({ extended: true })); // POST formulaires

// ------------ DONNÉES EN MÉMOIRE ------------
let musiquesCache = [];

// Fonction pour charger le CSV au démarrage
function chargerMusiques() {
  musiquesCache = [];
  return new Promise((resolve, reject) => {
    // On cherche le fichier musique.csv à la racine (à côté de index.js)
    fs.createReadStream(path.join(__dirname, 'musique.csv'))
      .pipe(csv())
      .on('data', (data) => {
        data.votes = 0;  // Initialisation du compteur de votes
        musiquesCache.push(data);
      })
      .on('end', () => resolve())
      .on('error', (err) => reject(err));
  });
}

// Charger le CSV au démarrage
chargerMusiques().then(() => {
  console.log(`✅ SUCCÈS : ${musiquesCache.length} musiques chargées en mémoire.`);

  // ------------ ROUTES ------------
  
  // --- Page Accueil
  app.get('/', (req, res) => {
    const accueilPath = path.join(__dirname, 'public', 'index.html');
    fs.readFile(accueilPath, 'utf8', (err, template) => {
      if (err) return res.status(500).send('Erreur lecture index.html');
      res.send(template);
    });
  });

  // --- Page principale (liste des musiques à voter)
  // --- Page principale (liste des musiques à voter)
  app.get('/musique', (req, res) => {
    const templatePath = path.join(__dirname, 'public', 'template.html');

    // 1. On groupe les musiques par Style
    const musiquesParStyle = {};

    musiquesCache.forEach((musique, index) => {
      const style = musique.style || 'Autre'; // Si pas de style, on met "Autre"
      if (!musiquesParStyle[style]) {
        musiquesParStyle[style] = [];
      }
      // IMPORTANT : On garde l'index original pour que le vote fonctionne !
      musiquesParStyle[style].push({ ...musique, originalIndex: index });
    });

    // 2. On génère le HTML (Accordéons)
    // On trie les styles par ordre alphabétique
    const stylesTries = Object.keys(musiquesParStyle).sort();

    const cardsHTML = stylesTries.map(style => {
      const chansons = musiquesParStyle[style];
      
      // On génère les cartes pour ce style
      const chansonsHTML = chansons.map(m => `
        <div class="music-card">
          <input type="checkbox" id="music-${m.originalIndex}" name="selection" value="${m.originalIndex}">
          <label for="music-${m.originalIndex}">
             <div class="card-content">
                <h3>${m.titre}</h3>
                <p>${m.artiste}</p>
             </div>
          </label>
        </div>
      `).join('');

      // On retourne le bloc <details> (l'accordéon)
      return `
        <details class="genre-group">
          <summary class="genre-header">
            <span class="genre-title">${style}</span>
            <span class="genre-count">${chansons.length}</span>
          </summary>
          <div class="genre-content">
            ${chansonsHTML}
          </div>
        </details>
      `;
    }).join('\n');

    // ... (Tout le début de la route /musique reste pareil) ...

    // 3. Injection dans le template
    fs.readFile(templatePath, 'utf8', (err, template) => {
      if (err) {
        console.error("❌ ERREUR : Impossible de lire public/template.html");
        return res.status(500).send('Erreur lecture template HTML');
      }

      // --- CORRECTION CRITIQUE ICI ---
      // On remplace le mot-clé {{LISTE_ICI}} par le HTML des cartes
      // Si tu utilisais replace("", ...) ou replace(new RegExp(""), ...), C'EST ÇA L'ERREUR.
      
      const html = template.replace('{{LISTE_ICI}}', cardsHTML);
      
      res.send(html);
    });
  });

  // --- Page vote (confirmation)
  app.get('/vote', (req, res) => {
    const index = Number(req.query.index); // Pour le vote simple (legacy)
    
    // Si c'est juste une redirection ou un affichage
    const votePath = path.join(__dirname, 'public', 'vote.html');
    fs.readFile(votePath, 'utf8', (err, template) => {
      if (err) return res.status(500).send('Erreur lecture vote.html');
      
      // On affiche juste un message générique ou le détail si disponible
      let detail = "";
      if (!isNaN(index) && musiquesCache[index]) {
         musiquesCache[index].votes++;
         detail = `<li><strong>${musiquesCache[index].titre}</strong> - ${musiquesCache[index].artiste}</li>`;
      }
      
      const html = template.replace('', detail);
      res.send(html);
    });
  });

  // --- Traitement du vote multiple (FORMULAIRE)
  // --- Traitement du vote multiple (Compatible avec script.js)
  app.post('/vote-multiple', (req, res) => {
    // script.js envoie une liste d'index sous le nom "indexes"
    const indexes = req.body.indexes;

    if (!indexes || !Array.isArray(indexes)) {
        console.log("⚠️ Aucune donnée de vote reçue ou format incorrect");
        return res.status(400).send('Erreur de données');
    }

    // On parcourt les index reçus pour ajouter les votes
    let votesAjoutes = 0;
    for (const idx of indexes) {
        // Sécurité : on vérifie que l'index existe vraiment
        if (musiquesCache[idx]) {
            musiquesCache[idx].votes++;
            votesAjoutes++;
        }
    }

    console.log(`✅ ${votesAjoutes} votes enregistrés !`);
    
    // On renvoie "OK" au script.js qui se chargera de la redirection
    res.sendStatus(200);
  });

  // --- Page classement HTML
  app.get('/classement', (req, res) => {
    const classementPath = path.join(__dirname, 'public', 'classement.html');
    fs.readFile(classementPath, 'utf8', (err, template) => {
      if (err) return res.status(500).send('Erreur lecture classement.html');
      res.send(template);
    });
  });

  // --- Page admin
  app.get('/admin', (req, res) => {
    const pass = req.query.pass;
    // Vérification basique du mot de passe
    if (pass !== ADMIN_PASSWORD) {
        return res.status(403).send(`
            <h1>Accès Refusé</h1>
            <p>Mot de passe incorrect.</p>
            <form action="/admin" method="get">
                <input type="password" name="pass" placeholder="Mot de passe">
                <button>Entrer</button>
            </form>
        `);
    }

    const adminPath = path.join(__dirname, 'public', 'admin.html');
    fs.readFile(adminPath, 'utf8', (err, template) => {
      if (err) return res.status(500).send('Erreur lecture admin.html');
      res.send(template);
    });
  });

  // --- API JSON classement (utilisé par le JS client de classement.html)
  app.get('/api/classement', (req, res) => {
    const classement = [...musiquesCache].sort((a, b) => b.votes - a.votes);
    res.json(classement);
  });

  // --- API JSON pour admin (gestion)
  // DANS index.js

// --- API JSON pour admin (gestion)
app.get('/api/musiques', (req, res) => {
  // 1. On attache l'index réel (original) à chaque musique AVANT de trier
  const listeAvecId = musiquesCache.map((musique, index) => ({
      ...musique,
      realIndex: index // <--- C'est ça la clé !
  }));

  // 2. On trie par votes
  const triees = listeAvecId.sort((a, b) => b.votes - a.votes);
  
  res.json(triees);
});

  // --- Supprimer musique (admin - via fetch)
  app.post('/admin/remove', (req, res) => {
    const index = Number(req.body.index);
    const pass = req.body.pass;

    if (pass !== ADMIN_PASSWORD) return res.status(403).send('Accès refusé');
    if (isNaN(index) || index < 0 || index >= musiquesCache.length) {
      return res.status(400).send('Index invalide');
    }

    const removed = musiquesCache.splice(index, 1)[0];
    console.log(`🗑️ Musique retirée : ${removed.titre}`);
    res.status(200).send('OK');
  });

  // ------------ SERVEUR ------------
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 SERVEUR DÉMARRÉ !`);
    console.log(`👉 Accède au vote ici : http://localhost:${PORT}/musique`);
    console.log(`---------------------------------------------------\n`);
  });

}).catch(err => {
  console.error('❌ ERREUR CRITIQUE lors du chargement des musiques:', err);
});