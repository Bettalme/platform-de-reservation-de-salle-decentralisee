const ReservationSalle = artifacts.require("ReservationSalle");

module.exports = function (deployer) {
  deployer.deploy(ReservationSalle);
};
