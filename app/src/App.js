import React, { useState, useEffect } from 'react';
import Web3 from 'web3';
import ReservationSalleContract from './contracts/ReservationSalle.json';
import './App.css';

// Connect directly to Ganache — avoids MetaMask chain ID misconfiguration
const GANACHE_URL = 'http://127.0.0.1:7545';

function App() {
  const [account, setAccount] = useState('');
  const [web3, setWeb3] = useState(null);
  const [contract, setContract] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [salles, setSalles] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });

  const [selectedSalle, setSelectedSalle] = useState('');
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [nomSalle, setNomSalle] = useState('');
  const [capaciteSalle, setCapaciteSalle] = useState('');

  useEffect(() => {
    loadBlockchainData();
  }, []);

  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 5000);
  };

  const loadBlockchainData = async () => {
    try {
      // Step 1: Get the user's account from MetaMask
      if (!window.ethereum) {
        showMessage('MetaMask non détecté. Veuillez installer MetaMask.', 'error');
        setLoading(false);
        return;
      }
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      const mmAccounts = await window.ethereum.request({ method: 'eth_accounts' });
      const userAccount = mmAccounts[0];
      setAccount(userAccount);

      // Step 2: Connect Web3 DIRECTLY to Ganache (not via MetaMask provider)
      const w3 = new Web3(GANACHE_URL);
      setWeb3(w3);

      // Step 3: Find deployed contract
      const networkId = await w3.eth.net.getId();
      console.log('Ganache Network ID:', Number(networkId));

      const deployedNetworks = ReservationSalleContract.networks;
      const deployedNetwork =
        deployedNetworks[Number(networkId)] ||
        deployedNetworks[Number(networkId).toString()] ||
        Object.values(deployedNetworks)[0] ||
        null;

      if (!deployedNetwork) {
        showMessage('Contrat non déployé. Relancez truffle migrate.', 'error');
        setLoading(false);
        return;
      }

      console.log('Contract address:', deployedNetwork.address);

      // Step 4: Create contract instance
      const instance = new w3.eth.Contract(
        ReservationSalleContract.abi,
        deployedNetwork.address
      );
      setContract(instance);

      // Step 5: Check if user is admin
      const adminAddr = await instance.methods.admin().call();
      setIsAdmin(adminAddr.toLowerCase() === userAccount.toLowerCase());

      // Step 6: Load salles and reservations
      await chargerDonnees(instance, userAccount);
      setLoading(false);
    } catch (err) {
      console.error('Erreur loadBlockchainData:', err);
      showMessage('Erreur de connexion: ' + err.message, 'error');
      setLoading(false);
    }
  };

  const chargerDonnees = async (instance, userAccount) => {
    const nbSalles = await instance.methods.nombreSalles().call();
    const sallesList = [];
    for (let i = 1; i <= Number(nbSalles); i++) {
      const s = await instance.methods.getSalle(i).call();
      sallesList.push({
        id: Number(s[0]),
        nom: s[1],
        capacite: Number(s[2]),
        disponible: s[3]
      });
    }
    setSalles(sallesList);

    const nbRes = await instance.methods.nombreReservations().call();
    const resList = [];
    for (let i = 1; i <= Number(nbRes); i++) {
      const r = await instance.methods.getReservation(i).call();
      resList.push({
        id: Number(r[0]),
        salleId: Number(r[1]),
        reserveur: r[2],
        dateDebut: Number(r[3]),
        dateFin: Number(r[4]),
        active: r[5]
      });
    }
    setReservations(resList);
  };

  const reserverSalle = async () => {
    if (!selectedSalle || !dateDebut || !dateFin) {
      showMessage('Veuillez remplir tous les champs.', 'error');
      return;
    }
    const debut = Math.floor(new Date(dateDebut).getTime() / 1000);
    const fin = Math.floor(new Date(dateFin).getTime() / 1000);
    if (debut >= fin) {
      showMessage('La date de fin doit être après la date de début.', 'error');
      return;
    }
    setLoading(true);
    try {
      await contract.methods
        .reserverSalle(Number(selectedSalle), debut, fin)
        .send({ from: account, gas: 300000 });
      showMessage('Réservation effectuée avec succès !');
      setSelectedSalle('');
      setDateDebut('');
      setDateFin('');
      await chargerDonnees(contract, account);
    } catch (err) {
      showMessage('Erreur: ' + err.message, 'error');
    }
    setLoading(false);
  };

  const annulerReservation = async (id) => {
    setLoading(true);
    try {
      await contract.methods
        .annulerReservation(id)
        .send({ from: account, gas: 100000 });
      showMessage('Réservation annulée avec succès !');
      await chargerDonnees(contract, account);
    } catch (err) {
      showMessage('Erreur: ' + err.message, 'error');
    }
    setLoading(false);
  };

  const ajouterSalle = async () => {
    if (!nomSalle || !capaciteSalle) {
      showMessage('Veuillez remplir le nom et la capacité.', 'error');
      return;
    }
    setLoading(true);
    try {
      await contract.methods
        .ajouterSalle(nomSalle, Number(capaciteSalle))
        .send({ from: account, gas: 200000 });
      showMessage('Salle ajoutée avec succès !');
      setNomSalle('');
      setCapaciteSalle('');
      await chargerDonnees(contract, account);
    } catch (err) {
      showMessage('Erreur: ' + err.message, 'error');
    }
    setLoading(false);
  };

  const toggleDisponibilite = async (id) => {
    setLoading(true);
    try {
      await contract.methods
        .toggleDisponibilite(id)
        .send({ from: account, gas: 100000 });
      showMessage('Disponibilité mise à jour !');
      await chargerDonnees(contract, account);
    } catch (err) {
      showMessage('Erreur: ' + err.message, 'error');
    }
    setLoading(false);
  };

  const formatDate = (ts) =>
    new Date(ts * 1000).toLocaleString('fr-FR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });

  const mesReservations = reservations.filter(
    r => r.reserveur.toLowerCase() === account.toLowerCase()
  );
  const autresReservations = reservations.filter(
    r => r.reserveur.toLowerCase() !== account.toLowerCase() && r.active
  );

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p>Connexion à la blockchain...</p>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <div className="header-title">
            <span className="header-icon">🏢</span>
            <div>
              <h1>Réservation de Salle</h1>
              <p className="header-sub">Plateforme Décentralisée — EMSI Blockchain</p>
            </div>
          </div>
          <div className="account-info">
            <span className="account-dot"></span>
            <div>
              <p className="account-label">{isAdmin ? 'Administrateur' : 'Utilisateur'}</p>
              <p className="account-addr">{account.substring(0, 6)}...{account.substring(38)}</p>
            </div>
          </div>
        </div>
      </header>

      {message.text && (
        <div className={`message-banner ${message.type}`}>
          {message.type === 'error' ? '✗' : '✓'} {message.text}
        </div>
      )}

      <main className="main">
        {/* SALLES */}
        <section className="section">
          <h2 className="section-title">Salles Disponibles</h2>
          <div className="salles-grid">
            {salles.map(salle => (
              <div key={salle.id} className={`salle-card ${!salle.disponible ? 'unavailable' : ''}`}>
                <div className="salle-header">
                  <span className="salle-icon">🚪</span>
                  <span className={`badge ${salle.disponible ? 'badge-green' : 'badge-red'}`}>
                    {salle.disponible ? 'Disponible' : 'Indisponible'}
                  </span>
                </div>
                <h3 className="salle-nom">{salle.nom}</h3>
                <p className="salle-capacite">👥 Capacité : {salle.capacite} personnes</p>
                {isAdmin && (
                  <button className="btn-toggle" onClick={() => toggleDisponibilite(salle.id)}>
                    {salle.disponible ? 'Désactiver' : 'Activer'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* RESERVATION FORM */}
        <section className="section">
          <h2 className="section-title">Nouvelle Réservation</h2>
          <div className="card form-card">
            <div className="form-grid">
              <div className="form-group">
                <label>Salle</label>
                <select value={selectedSalle} onChange={e => setSelectedSalle(e.target.value)}>
                  <option value="">-- Sélectionner une salle --</option>
                  {salles.filter(s => s.disponible).map(s => (
                    <option key={s.id} value={s.id}>
                      {s.nom} ({s.capacite} pers.)
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Date et heure de début</label>
                <input
                  type="datetime-local"
                  value={dateDebut}
                  onChange={e => setDateDebut(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Date et heure de fin</label>
                <input
                  type="datetime-local"
                  value={dateFin}
                  onChange={e => setDateFin(e.target.value)}
                />
              </div>
            </div>
            <button className="btn-primary" onClick={reserverSalle}>
              Confirmer la réservation
            </button>
          </div>
        </section>

        {/* MES RESERVATIONS */}
        <section className="section">
          <h2 className="section-title">Mes Réservations ({mesReservations.length})</h2>
          {mesReservations.length === 0 ? (
            <div className="card empty-state">
              <p>Vous n'avez aucune réservation pour le moment.</p>
            </div>
          ) : (
            <div className="card table-card">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Salle</th>
                    <th>Début</th>
                    <th>Fin</th>
                    <th>Statut</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {mesReservations.map(res => (
                    <tr key={res.id} className={!res.active ? 'row-cancelled' : ''}>
                      <td>{res.id}</td>
                      <td>{salles.find(s => s.id === res.salleId)?.nom || '—'}</td>
                      <td>{formatDate(res.dateDebut)}</td>
                      <td>{formatDate(res.dateFin)}</td>
                      <td>
                        <span className={`badge ${res.active ? 'badge-green' : 'badge-grey'}`}>
                          {res.active ? 'Active' : 'Annulée'}
                        </span>
                      </td>
                      <td>
                        {res.active && (
                          <button className="btn-danger" onClick={() => annulerReservation(res.id)}>
                            Annuler
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* AUTRES RESERVATIONS */}
        {autresReservations.length > 0 && (
          <section className="section">
            <h2 className="section-title">Réservations Actives des Autres Utilisateurs</h2>
            <div className="card table-card">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Salle</th>
                    <th>Réserveur</th>
                    <th>Début</th>
                    <th>Fin</th>
                  </tr>
                </thead>
                <tbody>
                  {autresReservations.map(res => (
                    <tr key={res.id}>
                      <td>{res.id}</td>
                      <td>{salles.find(s => s.id === res.salleId)?.nom || '—'}</td>
                      <td className="addr-cell">
                        {res.reserveur.substring(0, 8)}...{res.reserveur.substring(38)}
                      </td>
                      <td>{formatDate(res.dateDebut)}</td>
                      <td>{formatDate(res.dateFin)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ADMIN PANEL */}
        {isAdmin && (
          <section className="section">
            <h2 className="section-title">Panel Administrateur</h2>
            <div className="card form-card admin-card">
              <h3>Ajouter une nouvelle salle</h3>
              <div className="form-grid">
                <div className="form-group">
                  <label>Nom de la salle</label>
                  <input
                    type="text"
                    placeholder="Ex: Salle Innovation"
                    value={nomSalle}
                    onChange={e => setNomSalle(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Capacité (personnes)</label>
                  <input
                    type="number"
                    placeholder="Ex: 25"
                    value={capaciteSalle}
                    onChange={e => setCapaciteSalle(e.target.value)}
                    min="1"
                  />
                </div>
              </div>
              <button className="btn-admin" onClick={ajouterSalle}>
                Ajouter la salle
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="footer">
        <p>Plateforme de Réservation Décentralisée — EMSI &copy; 2026 — Blockchain Module</p>
      </footer>
    </div>
  );
}

export default App;
