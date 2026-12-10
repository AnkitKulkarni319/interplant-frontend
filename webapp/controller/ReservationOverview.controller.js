
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageBox) {
    "use strict";

    return Controller.extend(
        "interplant.inventorycontroller.inventorycontroller.controller.ReservationOverview",
        {
            onInit: function () {

                const oReservationModel = new JSONModel({
                    items: [],
                    allItems: [],
                    showFilters: true,
                    filters: {
                        materials: [{ key: "", text: "All" }],
                        storageLocations: [{ key: "", text: "All" }],
                        statuses: [{ key: "", text: "All" }]
                    }
                });

                this.getView().setModel(oReservationModel);

                this._bindReservationTable();
                this._loadReservations();
            },

            _bindReservationTable: function () {

                const oTable = this.byId("reservationTable");
                const oTemplate = oTable.getItems()[0].clone();

                oTable.bindItems({
                    path: "/items",
                    template: oTemplate,
                    templateShareable: false
                });
            },

            _loadReservations: async function () {

                const oTable = this.byId("reservationTable");
                const oODataModel = this.getOwnerComponent().getModel();

                oTable.setBusy(true);

                let oBinding;

                try {

                    oBinding = oODataModel.bindList(
                        "/Reservations",
                        undefined,
                        undefined,
                        undefined,
                        {
                            $expand:
                                "material($select=materialCode,description)," +
                                "plant($select=plantCode,plantName)," +
                                "storageLocation($select=locationCode,locationName)"
                        }
                    );

                    const aContexts =
                        await oBinding.requestContexts(0, 1000);

                    const aReservations = [];

                    for (let i = 0; i < aContexts.length; i++) {

                        const oReservation = aContexts[i].getObject();

                        const oMaterial = oReservation.material || {};
                        const oPlant = oReservation.plant || {};
                        const oStorageLocation =
                            oReservation.storageLocation || {};

                        const sMaterialName = [
                            oMaterial.materialCode,
                            oMaterial.description
                        ].filter(Boolean).join(" - ");

                        aReservations.push({

                            materialName:
                                sMaterialName || "Not Available",

                            plantName:
                                oPlant.plantName || "Not Available",

                            storageLocationName:
                                oStorageLocation.locationName ||
                                "Not Available",

                            batchNumber:
                                oReservation.batchNumber || "",

                            reservedQty:
                                oReservation.reservedQty,

                            releasedQty:
                                oReservation.releasedQty,

                            consumedQty:
                                oReservation.consumedQty,

                            status:
                                oReservation.status || "",

                            requirementReference:
                                oReservation.requirementReference || ""
                        });
                    }

                    const oModel = this.getView().getModel();

                    oModel.setProperty("/allItems", aReservations);

                    this._buildFilterOptions(aReservations);
                    this._applyFilters();

                    console.log(
                        "Reservations loaded:",
                        aReservations.length
                    );

                } catch (oError) {

                    console.error("Reservation loading error:", oError);

                    MessageBox.error(
                        "Failed to load reservations. Please try again."
                    );

                } finally {

                    if (oBinding) {
                        oBinding.destroy();
                    }

                    oTable.setBusy(false);
                }
            },

            _getUniqueOptions: function (aItems, sProperty) {

                const aValues = [];
                const oSeen = {};

                for (let i = 0; i < aItems.length; i++) {

                    const sValue = aItems[i][sProperty];

                    if (sValue && !oSeen[sValue]) {

                        oSeen[sValue] = true;

                        aValues.push({
                            key: sValue,
                            text: sValue
                        });
                    }
                }

                aValues.sort(function (a, b) {
                    return a.text.localeCompare(b.text);
                });

                aValues.unshift({
                    key: "",
                    text: "All"
                });

                return aValues;
            },

            _buildFilterOptions: function (aReservations) {

                const oModel = this.getView().getModel();

                oModel.setProperty(
                    "/filters/materials",
                    this._getUniqueOptions(
                        aReservations,
                        "materialName"
                    )
                );

                oModel.setProperty(
                    "/filters/storageLocations",
                    this._getUniqueOptions(
                        aReservations,
                        "storageLocationName"
                    )
                );

                oModel.setProperty(
                    "/filters/statuses",
                    this._getUniqueOptions(
                        aReservations,
                        "status"
                    )
                );
            },

            onFilterChange: function () {
                this._applyFilters();
            },

            _applyFilters: function () {

                const oModel = this.getView().getModel();

                const sMaterial =
                    this.byId("materialFilter").getSelectedKey();

                const sStorageLocation =
                    this.byId("storageLocationFilter").getSelectedKey();

                const sStatus =
                    this.byId("statusFilter").getSelectedKey();

                const aAllItems = oModel.getProperty("/allItems");

                const aFilteredItems = aAllItems.filter(function (oItem) {

                    return (
                        (!sMaterial ||
                            oItem.materialName === sMaterial) &&

                        (!sStorageLocation ||
                            oItem.storageLocationName === sStorageLocation) &&

                        (!sStatus ||
                            oItem.status === sStatus)
                    );
                });

                oModel.setProperty("/items", aFilteredItems);
            },

            onResetFilters: function () {

                this.byId("materialFilter").setSelectedKey("");
                this.byId("storageLocationFilter").setSelectedKey("");
                this.byId("statusFilter").setSelectedKey("");

                this._applyFilters();
            },

            onToggleFilters: function () {

                const oModel = this.getView().getModel();

                const bShowFilters =
                    oModel.getProperty("/showFilters");

                oModel.setProperty(
                    "/showFilters",
                    !bShowFilters
                );
            },

            onRefresh: function () {
                this._loadReservations();
            },

            onNavBack: function () {

                this.getOwnerComponent()
                    .getRouter()
                    .navTo("InventoryControllerHome");
            }
        }
    );
});
