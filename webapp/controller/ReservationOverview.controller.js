
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend(
        "warehouse.readonlyplanner.readonlyplanner.controller.ReservationOverview",
        {

            onInit: function () {

                this._allReservations = [];
                this._searchText = "";

                this.getView().setModel(new JSONModel({
                    totalRecords: 0,
                    activeRecords: 0,
                    releasedRecords: 0,
                    results: []
                }), "reservation");

                this._loadReservations();
            },

            _loadReservations: async function () {

                var oModel = this.getOwnerComponent().getModel();

                if (!oModel) {
                    MessageBox.error("InventoryService model was not found.");
                    return;
                }

                this.getView().setBusy(true);

                try {

                    var oBinding = oModel.bindList(
                        "/Reservations"
                    );

                    var aContexts =
                        await oBinding.requestContexts(0, 1000);

                    this._allReservations = aContexts.map(
                        function (oContext) {

                            var oData = oContext.getObject();

                            var sStatus = String(
                                oData.status || ""
                            ).toUpperCase();

                            if (
                                sStatus === "ACTIVE" ||
                                sStatus === "PARTIALLY_RELEASED"
                            ) {
                                oData.statusState = "Success";
                            } else if (sStatus === "RELEASED") {
                                oData.statusState = "Information";
                            } else {
                                oData.statusState = "None";
                            }

                            return oData;
                        }
                    );

                    this._updateOverview();
                    this._applySearch();

                    this.getView().setBusy(false);

                    MessageToast.show(
                        "Reservation records loaded."
                    );

                } catch (oError) {

                    console.error(
                        "Reservation loading error:",
                        oError
                    );

                    this.getView().setBusy(false);

                    MessageBox.error(
                        "Unable to load reservation records. Check the browser console."
                    );
                }
            },

            _updateOverview: function () {

                var nActive = 0;
                var nReleased = 0;

                this._allReservations.forEach(function (oReservation) {

                    var sStatus = String(
                        oReservation.status || ""
                    ).toUpperCase();

                    if (
                        sStatus === "ACTIVE" ||
                        sStatus === "PARTIALLY_RELEASED"
                    ) {
                        nActive++;
                    }

                    if (sStatus === "RELEASED") {
                        nReleased++;
                    }
                });

                this.getView().getModel("reservation").setData({
                    totalRecords: this._allReservations.length,
                    activeRecords: nActive,
                    releasedRecords: nReleased,
                    results: this._allReservations
                });
            },

            onSearch: function (oEvent) {

                this._searchText =
                    oEvent.getParameter("newValue") || "";

                this._applySearch();
            },

            _applySearch: function () {

                var sSearch = this._searchText.toLowerCase();

                var aFiltered = this._allReservations.filter(
                    function (oReservation) {

                        return (
                            !sSearch ||

                            String(oReservation.requirementReference || "")
                                .toLowerCase().includes(sSearch) ||

                            String(oReservation.status || "")
                                .toLowerCase().includes(sSearch) ||

                            String(oReservation.ID || "")
                                .toLowerCase().includes(sSearch)
                        );
                    }
                );

                this.getView().getModel("reservation").setProperty(
                    "/results",
                    aFiltered
                );
            },

            onRefresh: function () {

                this._searchText = "";

                this.byId("reservationSearch").setValue("");

                this._loadReservations();
            }

        }
    );
});
