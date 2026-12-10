sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend(
        "warehouse.readonlyplanner.readonlyplanner.controller.StockOverview",
        {

            onInit: function () {

                this._allStock = [];

                this.getView().setModel(new JSONModel({
                    totalRecords: 0,
                    totalMaterials: 0
                }), "overview");

                this.getView().setModel(new JSONModel({
                    results: []
                }), "stock");

                this.getView().setModel(new JSONModel({
                    materials: [
                        { key: "", text: "All Materials" }
                    ],
                    storageLocations: [
                        { key: "", text: "All Storage Locations" }
                    ]
                }), "filters");

                this._loadStockData();
            },

            _loadStockData: async function () {

                var oModel = this.getOwnerComponent().getModel();

                if (!oModel) {
                    MessageBox.error("InventoryService model was not found.");
                    return;
                }

                try {

                    var oBinding = oModel.bindList(
                        "/StockBalances",
                        null,
                        [],
                        [],
                        {
                            $select: "ID,batchNumber,unrestrictedQty,reservedQty,qualityQty,blockedQty,material_ID,plant_ID,storageLocation_ID,storageBin_ID"
                        }
                    );

                    var aContexts = await oBinding.requestContexts(0, 1000);

                    this._allStock = aContexts.map(function (oContext) {
                        return oContext.getObject();
                    });

                    await this._loadMasterData();

                    this._updateOverview();
                    this._updateFilterOptions();
                    this._applyFilters();

                    MessageToast.show("Stock overview loaded.");

                } catch (oError) {

                    console.error("Stock loading error:", oError);

                    MessageBox.error(
                        "Unable to load stock balances. Check the browser console."
                    );
                }
            },

            _loadMasterData: async function () {

                var oModel = this.getOwnerComponent().getModel();

                var aRequests = [
                    {
                        path: "/Materials",
                        foreignKey: "material_ID",
                        displayField: "description",
                        map: {}
                    },
                    {
                        path: "/Plants",
                        foreignKey: "plant_ID",
                        displayField: "plantName",
                        map: {}
                    },
                    {
                        path: "/StorageLocations",
                        foreignKey: "storageLocation_ID",
                        displayField: "locationName",
                        map: {}
                    },
                    {
                        path: "/StorageBins",
                        foreignKey: "storageBin_ID",
                        displayField: "binCode",
                        map: {}
                    }
                ];

                for (var i = 0; i < aRequests.length; i++) {

                    var oRequest = aRequests[i];

                    var oBinding = oModel.bindList(oRequest.path);
                    var aContexts = await oBinding.requestContexts(0, 1000);

                    aContexts.forEach(function (oContext) {

                        var oData = oContext.getObject();

                        oRequest.map[oData.ID] =
                            oData[oRequest.displayField] || oData.ID;

                    });
                }

                this._allStock.forEach(function (oStock) {

                    oStock.materialName =
                        aRequests[0].map[oStock.material_ID] ||
                        oStock.material_ID || "";

                    oStock.plantName =
                        aRequests[1].map[oStock.plant_ID] ||
                        oStock.plant_ID || "";

                    oStock.storageLocationName =
                        aRequests[2].map[oStock.storageLocation_ID] ||
                        oStock.storageLocation_ID || "";

                    oStock.storageBinName =
                        aRequests[3].map[oStock.storageBin_ID] ||
                        oStock.storageBin_ID || "";

                });
            },

            _updateOverview: function () {

                var aMaterials = [];

                this._allStock.forEach(function (oStock) {

                    if (
                        oStock.material_ID &&
                        aMaterials.indexOf(oStock.material_ID) === -1
                    ) {
                        aMaterials.push(oStock.material_ID);
                    }
                });

                this.getView().getModel("overview").setData({
                    totalRecords: this._allStock.length,
                    totalMaterials: aMaterials.length
                });
            },

            _updateFilterOptions: function () {

                var aMaterials = [
                    { key: "", text: "All Materials" }
                ];

                var aMaterialIDs = [];

                this._allStock.forEach(function (oStock) {

                    if (
                        oStock.material_ID &&
                        aMaterialIDs.indexOf(oStock.material_ID) === -1
                    ) {
                        aMaterialIDs.push(oStock.material_ID);

                        aMaterials.push({
                            key: oStock.material_ID,
                            text: oStock.materialName
                        });
                    }
                });

                this.getView().getModel("filters").setProperty(
                    "/materials",
                    aMaterials
                );

                this._updateStorageLocations();
            },

            _updateStorageLocations: function () {

                var aStorageLocations = [
                    { key: "", text: "All Storage Locations" }
                ];

                var aStorageIDs = [];

                this._allStock.forEach(function (oStock) {

                    if (
                        oStock.storageLocation_ID &&
                        aStorageIDs.indexOf(oStock.storageLocation_ID) === -1
                    ) {
                        aStorageIDs.push(oStock.storageLocation_ID);

                        aStorageLocations.push({
                            key: oStock.storageLocation_ID,
                            text: oStock.storageLocationName
                        });
                    }
                });

                this.getView().getModel("filters").setProperty(
                    "/storageLocations",
                    aStorageLocations
                );
            },

            onFilterChange: function () {
                this._applyFilters();
            },

            _applyFilters: function () {

                var sMaterial =
                    this.byId("materialFilter").getSelectedKey();

                var sStorage =
                    this.byId("storageFilter").getSelectedKey();

                var aFilteredStock = this._allStock.filter(function (oStock) {

                    var bMaterialMatch =
                        !sMaterial || oStock.material_ID === sMaterial;

                    var bStorageMatch =
                        !sStorage ||
                        oStock.storageLocation_ID === sStorage;

                    return bMaterialMatch && bStorageMatch;
                });

                this.getView().getModel("stock").setProperty(
                    "/results",
                    aFilteredStock
                );
            },

            onResetFilters: function () {

                this.byId("materialFilter").setSelectedKey("");
                this.byId("storageFilter").setSelectedKey("");

                this._applyFilters();
            },

            onRefresh: function () {
                this._loadStockData();
            }

        }
    );
});