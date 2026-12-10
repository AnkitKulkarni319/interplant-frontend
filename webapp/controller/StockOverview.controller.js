
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (
    Controller,
    JSONModel,
    Filter,
    FilterOperator,
    MessageToast,
    MessageBox
) {
    "use strict";

    return Controller.extend(
        "warehouse.warehouseoperator.controller.StockOverview",
        {

            onInit: function () {

                var oStockModel = new JSONModel({
                    rows: [],
                    plantOptions: [
                        {
                            key: "",
                            text: "All Plants"
                        }
                    ],
                    locationOptions: [
                        {
                            key: "",
                            text: "All Storage Locations"
                        }
                    ]
                });

                this.getView().setModel(
                    oStockModel,
                    "stock"
                );

                this._stockBinding = null;

            },

            // Load stock balances from InventoryService
            loadStock: function () {

                var oInventoryModel =
                    this.getView().getModel("inventory");

                if (!oInventoryModel) {
                    MessageBox.error(
                        "Inventory model is not available."
                    );
                    return;
                }

                if (!this._stockBinding) {

                    this._stockBinding = oInventoryModel.bindList(
                        "/StockBalances",
                        null,
                        null,
                        null,
                        {
                            $expand: {
                                material: {
                                    $select: [
                                        "materialCode",
                                        "description"
                                    ]
                                },
                                plant: {
                                    $select: [
                                        "plantCode",
                                        "plantName"
                                    ]
                                },
                                storageLocation: {
                                    $select: [
                                        "locationCode",
                                        "locationName"
                                    ]
                                }
                            }
                        }
                    );

                } else {

                    this._stockBinding.refresh();

                }

                this._stockBinding.requestContexts(0, 1000)

                    .then(function (aContexts) {

                        var aRows = [];
                        var aPlantOptions = [
                            {
                                key: "",
                                text: "All Plants"
                            }
                        ];

                        aContexts.forEach(function (oContext) {

                            var oStock = oContext.getObject();

                            var oMaterial = oStock.material || {};
                            var oPlant = oStock.plant || {};
                            var oLocation =
                                oStock.storageLocation || {};

                            var nUnrestricted =
                                Number(oStock.unrestrictedQty) || 0;

                            var nReserved =
                                Number(oStock.reservedQty) || 0;

                            var nAvailable =
                                nUnrestricted - nReserved;

                            var sPlant =
                                (oPlant.plantCode || "") +
                                (oPlant.plantName
                                    ? " - " + oPlant.plantName
                                    : "");

                            var sLocation =
                                (oLocation.locationCode || "") +
                                (oLocation.locationName
                                    ? " - " + oLocation.locationName
                                    : "");

                            var sPlantKey =
                                oStock.plant_ID ||
                                oPlant.ID ||
                                sPlant;

                            var sLocationKey =
                                oStock.storageLocation_ID ||
                                oLocation.ID ||
                                sLocation;

                            // Populate unique Plant options
                            if (sPlantKey &&
                                !aPlantOptions.some(function (oOption) {
                                    return oOption.key === sPlantKey;
                                })) {

                                aPlantOptions.push({
                                    key: sPlantKey,
                                    text: sPlant
                                });

                            }

                            aRows.push({

                                material:
                                    oMaterial.materialCode ||
                                    oStock.material_ID,

                                plant: sPlant,

                                location: sLocation,

                                plantKey: sPlantKey,

                                locationKey: sLocationKey,

                                batchNumber:
                                    oStock.batchNumber,

                                unrestrictedQty:
                                    nUnrestricted,

                                reservedQty:
                                    nReserved,

                                qualityQty:
                                    Number(oStock.qualityQty) || 0,

                                blockedQty:
                                    Number(oStock.blockedQty) || 0,

                                availableQty:
                                    nAvailable

                            });

                        });

                        var oStockModel =
                            this.getView().getModel("stock");

                        oStockModel.setProperty(
                            "/rows",
                            aRows
                        );

                        oStockModel.setProperty(
                            "/plantOptions",
                            aPlantOptions
                        );

                        // Rebuild locations based on selected plant
                        this._updateLocationOptions();

                        // Apply selected filters
                        this._applyStockFilters();

                        MessageToast.show(
                            "Stock balances loaded successfully."
                        );

                    }.bind(this))

                    .catch(function (oError) {

                        console.error(
                            "Stock loading error:",
                            oError
                        );

                        MessageBox.error(
                            "Unable to load stock balances. " +
                            oError.message
                        );

                    });

            },

            // Handle Plant and Storage Location filter changes
            onStockFilterChange: function (oEvent) {

                var sSourceId =
                    oEvent.getSource().getId();

                if (sSourceId.indexOf("plantFilter") !== -1) {

                    this._updateLocationOptions();

                }

                this._applyStockFilters();

            },

            // Populate Storage Locations for selected Plant
            _updateLocationOptions: function () {

                var oStockModel =
                    this.getView().getModel("stock");

                var aRows =
                    oStockModel.getProperty("/rows") || [];

                var sPlantKey =
                    this.byId("plantFilter").getSelectedKey();

                var aLocationOptions = [
                    {
                        key: "",
                        text: "All Storage Locations"
                    }
                ];

                aRows.forEach(function (oRow) {

                    // Only include locations belonging to selected plant
                    if (sPlantKey &&
                        oRow.plantKey !== sPlantKey) {
                        return;
                    }

                    if (oRow.locationKey &&
                        !aLocationOptions.some(function (oOption) {
                            return oOption.key === oRow.locationKey;
                        })) {

                        aLocationOptions.push({
                            key: oRow.locationKey,
                            text: oRow.location
                        });

                    }

                });

                var sSelectedLocation =
                    this.byId("locationFilter").getSelectedKey();

                var bLocationExists =
                    aLocationOptions.some(function (oOption) {
                        return oOption.key === sSelectedLocation;
                    });

                // Reset location if it does not belong to selected plant
                if (!bLocationExists) {

                    this.byId("locationFilter").setSelectedKey("");

                }

                oStockModel.setProperty(
                    "/locationOptions",
                    aLocationOptions
                );

            },

            // Apply selected filters to Stock Overview table
            _applyStockFilters: function () {

                var oTable = this.byId("stockTable");

                var oBinding = oTable.getBinding("items");

                if (!oBinding) {
                    return;
                }

                var sPlantKey =
                    this.byId("plantFilter").getSelectedKey();

                var sLocationKey =
                    this.byId("locationFilter").getSelectedKey();

                var aFilters = [];

                if (sPlantKey) {

                    aFilters.push(
                        new Filter(
                            "plantKey",
                            FilterOperator.EQ,
                            sPlantKey
                        )
                    );

                }

                if (sLocationKey) {

                    aFilters.push(
                        new Filter(
                            "locationKey",
                            FilterOperator.EQ,
                            sLocationKey
                        )
                    );

                }

                oBinding.filter(aFilters);

            },

            // Reset Plant and Storage Location filters
            onResetStockFilters: function () {

                this.byId("plantFilter").setSelectedKey("");

                this.byId("locationFilter").setSelectedKey("");

                this._updateLocationOptions();

                this._applyStockFilters();

            }

        }
    );
});
