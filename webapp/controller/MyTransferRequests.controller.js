
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/Item",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (
    Controller,
    DateFormat,
    Item,
    Filter,
    FilterOperator,
    MessageToast,
    MessageBox
) {
    "use strict";

    return Controller.extend(
        "interplant.stock.storemanager.storemanager.controller.MyTransferRequests",
        {

            onInit: function () {
                this._mPlants = {};
                this._mStorageLocations = {};

                this._loadMasterData();
            },

            _normalizeId: function (sId) {
                if (sId === null || sId === undefined) {
                    return "";
                }

                return String(sId).trim().toLowerCase();
            },

           _loadMasterData: function () {
    var oInventoryModel = this.getOwnerComponent()
        .getModel("inventory");

    if (!oInventoryModel) {
        MessageBox.error("Inventory model is not available.");
        return;
    }

    var oSourcePlants = oInventoryModel.bindList("/Plants");
    var oDestinationPlants = oInventoryModel.bindList("/DestinationPlants");
    var oSourceLocations = oInventoryModel.bindList("/StorageLocations");
    var oDestinationLocations = oInventoryModel.bindList("/DestinationStorageLocations");

    Promise.all([
        oSourcePlants.requestContexts(0, 1000),
        oDestinationPlants.requestContexts(0, 1000),
        oSourceLocations.requestContexts(0, 1000),
        oDestinationLocations.requestContexts(0, 1000)
    ]).then(function (aResults) {

        var aSourcePlants = aResults[0];
        var aDestinationPlants = aResults[1];
        var aSourceLocations = aResults[2];
        var aDestinationLocations = aResults[3];

        this._mPlants = {};
        this._mStorageLocations = {};

        // Source and destination plant names
        aSourcePlants.concat(aDestinationPlants).forEach(function (oContext) {
            var oPlant = oContext.getObject();
            var sId = this._normalizeId(oPlant.ID);

            if (sId) {
                this._mPlants[sId] = oPlant.plantName;
            }
        }.bind(this));

        // Source and destination storage location names
        aSourceLocations.concat(aDestinationLocations).forEach(function (oContext) {
            var oLocation = oContext.getObject();
            var sId = this._normalizeId(oLocation.ID);

            if (sId) {
                this._mStorageLocations[sId] = oLocation.locationName;
            }
        }.bind(this));

        this._populatePlantFilters(aSourcePlants, aDestinationPlants);
        this._refreshRequestsTable();

    }.bind(this)).catch(function (oError) {
        console.error("Master data loading error:", oError);
        MessageBox.error("Unable to load master data: " + oError.message);
    });
},

            _populatePlantFilters: function (aSourcePlants, aDestinationPlants) {
    var oSourceFilter = this.byId("filterSourcePlant");
    var oDestinationFilter = this.byId("filterDestinationPlant");

    oSourceFilter.destroyItems();
    oDestinationFilter.destroyItems();

    oSourceFilter.addItem(new Item({
        key: "",
        text: "All Source Plants"
    }));

    oDestinationFilter.addItem(new Item({
        key: "",
        text: "All Destination Plants"
    }));

    aSourcePlants.forEach(function (oContext) {
        var oPlant = oContext.getObject();

        oSourceFilter.addItem(new Item({
            key: oPlant.ID,
            text: oPlant.plantCode + " - " + oPlant.plantName
        }));
    });

    aDestinationPlants.forEach(function (oContext) {
        var oPlant = oContext.getObject();

        oDestinationFilter.addItem(new Item({
            key: oPlant.ID,
            text: oPlant.plantCode + " - " + oPlant.plantName
        }));
    });

    oSourceFilter.setSelectedKey("");
    oDestinationFilter.setSelectedKey("");
},

            formatPlantName: function (sPlantId) {
                var sId = this._normalizeId(sPlantId);

                return this._mPlants[sId] || sPlantId || "-";
            },

            formatStorageLocationName: function (sLocationId) {
                var sId = this._normalizeId(sLocationId);

                return this._mStorageLocations[sId] ||
                    sLocationId ||
                    "-";
            },

            _updateRequestDisplayNames: function () {
                var aItems = this.byId("requestsTable").getItems();

                aItems.forEach(function (oItem) {
                    var oContext = oItem.getBindingContext();

                    if (!oContext) {
                        return;
                    }

                    var aCells = oItem.getCells();

                    aCells[1].setText(
                        this._mPlants[
                            this._normalizeId(
                                oContext.getProperty("sourcePlant_ID")
                            )
                        ] || "-"
                    );

                    aCells[2].setText(
                        this._mStorageLocations[
                            this._normalizeId(
                                oContext.getProperty("sourceStorageLocation_ID")
                            )
                        ] || "-"
                    );

                    aCells[3].setText(
                        this._mPlants[
                            this._normalizeId(
                                oContext.getProperty("destinationPlant_ID")
                            )
                        ] || "-"
                    );

                    aCells[4].setText(
                        this._mStorageLocations[
                            this._normalizeId(
                                oContext.getProperty("destinationStorageLocation_ID")
                            )
                        ] || "-"
                    );

                }.bind(this));
            },

            formatCreatedAt: function (vCreatedAt) {
                if (!vCreatedAt) {
                    return "-";
                }

                var oDate = new Date(vCreatedAt);

                if (isNaN(oDate.getTime())) {
                    return "-";
                }

                var oDateFormat = DateFormat.getDateTimeInstance({
                    pattern: "dd-MM-yyyy HH:mm"
                });

                return oDateFormat.format(oDate);
            },

            _applyRequestFilters: function () {
                var oTable = this.byId("requestsTable");
                var oBinding = oTable.getBinding("items");

                if (!oBinding) {
                    return;
                }

                var aFilters = [];

                var sSearch = this.byId("searchTransfer")
                    .getValue().trim();

                var sSourcePlant = this.byId("filterSourcePlant")
                    .getSelectedKey();

                var sDestinationPlant =
                    this.byId("filterDestinationPlant")
                        .getSelectedKey();

                var sStatus = this.byId("filterStatus")
                    .getSelectedKey();

                if (sSearch) {
                    aFilters.push(new Filter(
                        "transferNumber",
                        FilterOperator.Contains,
                        sSearch
                    ));
                }

                if (sSourcePlant) {
                    aFilters.push(new Filter(
                        "sourcePlant_ID",
                        FilterOperator.EQ,
                        sSourcePlant
                    ));
                }

                if (sDestinationPlant) {
                    aFilters.push(new Filter(
                        "destinationPlant_ID",
                        FilterOperator.EQ,
                        sDestinationPlant
                    ));
                }

                if (sStatus) {
                    aFilters.push(new Filter(
                        "status",
                        FilterOperator.EQ,
                        sStatus
                    ));
                }

                oBinding.filter(aFilters);
            },

            onSearchRequests: function () {
                this._applyRequestFilters();
            },

            onFilterChange: function () {
                this._applyRequestFilters();
            },

            onResetFilters: function () {
                this.byId("searchTransfer").setValue("");
                this.byId("filterSourcePlant").setSelectedKey("");
                this.byId("filterDestinationPlant").setSelectedKey("");
                this.byId("filterStatus").setSelectedKey("");

                this._applyRequestFilters();

                MessageToast.show("Filters cleared.");
            },

            _refreshRequestsTable: function () {
                var oTable = this.byId("requestsTable");
                var oBinding = oTable.getBinding("items");

                if (oBinding) {
                    oBinding.refresh();
                }
            },

            onRequestsUpdateFinished: function () {
                this._updateRequestDisplayNames();

                var aItems = this.byId("requestsTable").getItems();

                aItems.forEach(function (oItem) {
                    var oContext = oItem.getBindingContext();

                    if (!oContext) {
                        return;
                    }

                    var sStatus = oContext.getProperty("status");
                    var aCells = oItem.getCells();
                    var oManageButton = aCells[7];

                    if (oManageButton) {
                        oManageButton.setVisible(
                            String(sStatus || "").trim().toUpperCase() === "DRAFT"
                        );
                    }
                });
            },

            onRefresh: function () {
                this._loadMasterData();

                MessageToast.show(
                    "Refreshing transfer requests..."
                );
            },

            onManageItems: function (oEvent) {
                var oContext =
                    oEvent.getSource().getBindingContext();

                var sId = oContext.getProperty("ID");

                if (oContext.getProperty("status") !== "DRAFT") {
                    MessageBox.warning(
                        "Only DRAFT transfer requests can be managed."
                    );
                    return;
                }

                this.getOwnerComponent()
                    .getRouter()
                    .navTo("TransferItems", {
                        transferId: sId
                    });
            },

            onSelectionChange: function (oEvent) {
                var oItem = oEvent.getParameter("listItem");

                if (oItem) {
                    var sId = oItem.getBindingContext()
                        .getProperty("ID");

                    MessageToast.show(
                        "Selected transfer: " + sId
                    );
                }
            },

            onBack: function () {
                this.getOwnerComponent()
                    .getRouter()
                    .navTo("StoreManagerHome");
            }

        }
    );
});
