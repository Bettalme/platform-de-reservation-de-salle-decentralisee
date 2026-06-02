// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract ReservationSalle {

    struct Salle {
        uint256 id;
        string nom;
        uint256 capacite;
        bool disponible;
    }

    struct Reservation {
        uint256 id;
        uint256 salleId;
        address reserveur;
        uint256 dateDebut;
        uint256 dateFin;
        bool active;
    }

    address public admin;
    uint256 public nombreSalles;
    uint256 public nombreReservations;

    mapping(uint256 => Salle) public salles;
    mapping(uint256 => Reservation) public reservations;

    event SalleAjoutee(uint256 id, string nom, uint256 capacite);
    event SalleReservee(uint256 reservationId, uint256 salleId, address reserveur);
    event ReservationAnnulee(uint256 reservationId);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Seul l'admin peut effectuer cette action");
        _;
    }

    constructor() {
        admin = msg.sender;
        _ajouterSalle("Salle A - Reunions", 20);
        _ajouterSalle("Salle B - Conferences", 50);
        _ajouterSalle("Salle C - Formation", 30);
        _ajouterSalle("Amphitheatre", 100);
    }

    function _ajouterSalle(string memory _nom, uint256 _capacite) internal {
        nombreSalles++;
        salles[nombreSalles] = Salle(nombreSalles, _nom, _capacite, true);
        emit SalleAjoutee(nombreSalles, _nom, _capacite);
    }

    function ajouterSalle(string memory _nom, uint256 _capacite) public onlyAdmin {
        _ajouterSalle(_nom, _capacite);
    }

    function reserverSalle(uint256 _salleId, uint256 _dateDebut, uint256 _dateFin) public {
        require(_salleId > 0 && _salleId <= nombreSalles, "Salle invalide");
        require(salles[_salleId].disponible, "Salle non disponible");
        require(_dateFin > _dateDebut, "Date de fin invalide");
        require(_dateDebut > block.timestamp, "La date de debut doit etre dans le futur");

        for (uint256 i = 1; i <= nombreReservations; i++) {
            if (reservations[i].salleId == _salleId && reservations[i].active) {
                bool conflit = !(_dateFin <= reservations[i].dateDebut || _dateDebut >= reservations[i].dateFin);
                require(!conflit, "Salle deja reservee pour cette periode");
            }
        }

        nombreReservations++;
        reservations[nombreReservations] = Reservation(
            nombreReservations,
            _salleId,
            msg.sender,
            _dateDebut,
            _dateFin,
            true
        );

        emit SalleReservee(nombreReservations, _salleId, msg.sender);
    }

    function annulerReservation(uint256 _reservationId) public {
        require(_reservationId > 0 && _reservationId <= nombreReservations, "Reservation invalide");
        Reservation storage res = reservations[_reservationId];
        require(res.reserveur == msg.sender || msg.sender == admin, "Non autorise");
        require(res.active, "Reservation deja annulee");
        res.active = false;
        emit ReservationAnnulee(_reservationId);
    }

    function toggleDisponibilite(uint256 _salleId) public onlyAdmin {
        require(_salleId > 0 && _salleId <= nombreSalles, "Salle invalide");
        salles[_salleId].disponible = !salles[_salleId].disponible;
    }

    function getSalle(uint256 _id) public view returns (
        uint256, string memory, uint256, bool
    ) {
        Salle memory s = salles[_id];
        return (s.id, s.nom, s.capacite, s.disponible);
    }

    function getReservation(uint256 _id) public view returns (
        uint256, uint256, address, uint256, uint256, bool
    ) {
        Reservation memory r = reservations[_id];
        return (r.id, r.salleId, r.reserveur, r.dateDebut, r.dateFin, r.active);
    }
}
