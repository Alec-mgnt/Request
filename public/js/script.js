document.addEventListener('DOMContentLoaded', () => {

  // ----------------------
  // Boutons voter (template.html)
  // ----------------------
const form = document.getElementById('vote-form');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const checkedBoxes = Array.from(document.querySelectorAll('input[name="selection"]:checked'));

    if (checkedBoxes.length === 0) {
      alert('Veuillez sélectionner au moins une musique.');
      return;
    }
    if (checkedBoxes.length > 5) {
      alert('Sélectionnez maximum 5 musiques.');
      return;
    }

    const indexes = checkedBoxes.map(cb => Number(cb.value));

    try {
      const res = await fetch('/vote-multiple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ indexes })
      });

      if (res.ok) {
        window.location.href = '/classement';
      } else {
        const error = await res.text();
        alert('Erreur : ' + error);
      }
    } catch (err) {
      console.error(err);
      alert('Erreur lors de l’envoi du vote');
    }
  });
}



  // ----------------------
  // Classement (vote.html + classement.html)
  // ----------------------
  async function chargerClassement() {
    const container = document.getElementById('classement-container') || document.getElementById('classement');
    if (!container) return;

    try {
      const res = await fetch('/api/classement');
      const data = await res.json();
      if (container.id === 'classement') {
        // classement.html : liste ordonnée
        const ol = document.createElement('ol');
        data.forEach(m => {
          const li = document.createElement('li');
          li.textContent = `${m.titre} - ${m.artiste} (${m.votes} vote${m.votes>1?'s':''})`;
          ol.appendChild(li);
        });
        container.innerHTML = '';
        container.appendChild(ol);
      } else {
        // vote.html : cartes
        container.innerHTML = data.map(m => `
          <div class="music-card">
            <h3>${m.titre}</h3>
            <p><strong>Artiste:</strong> ${m.artiste}</p>
            <p><strong>Votes:</strong> ${m.votes}</p>
          </div>
        `).join('');
      }
    } catch (err) {
      console.error(err);
      container.innerHTML = '<p>Erreur de chargement du classement.</p>';
    }
  }

  if (document.getElementById('classement-container') || document.getElementById('classement')) {
    chargerClassement();
    setInterval(chargerClassement, 2000);
  }

  // ----------------------
  // Admin
  // ----------------------
  async function chargerAdminMusique(pass) {
    const container = document.getElementById('musique-container');
    if (!container || !pass) return;

    try {
      const res = await fetch('/api/musiques');
      const data = await res.json();
      if (data.length === 0) {
        container.innerHTML = "<p>Plus aucune musique à jouer.</p>";
        return;
      }

      container.innerHTML = data.map((m, i) => `
  <div class="music-card">
    <h3>#${i + 1} - ${m.titre}</h3>
    <p><strong>Artiste :</strong> ${m.artiste}</p>
    <p><strong>Votes :</strong> ${m.votes}</p>
    <button onclick="retirerMusique(${i})">Retirer</button>
  </div>
`).join('');

    } catch (err) {
      console.error(err);
      container.innerHTML = "<p>Erreur lors du chargement des musiques.</p>";
    }
  }

  window.retirerMusique = async function(index, pass) {
    try {
      const res = await fetch('/admin/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ index, pass })
      });
      if (res.ok) {
        chargerAdminMusique(pass);
      } else {
        const error = await res.text();
        alert('Erreur : ' + error);
      }
    } catch (err) {
      console.error(err);
      alert('Erreur lors de la suppression.');
    }
  }

  if (document.getElementById('musique-container') && window.pass) {
    chargerAdminMusique(window.pass);
    setInterval(() => chargerAdminMusique(window.pass), 2000);
  }

});