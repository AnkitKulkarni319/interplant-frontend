sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend(
        "warehouse.readonlyplanner.readonlyplanner.controller.StockAvailability",
        {

            onInit: function () {

                this._allStock = [];
                this._searchText = "";

                this.getView().setModel(new JSONModel({
                    totalRecords: 0,
                    totalAvailable: "0.000",
                    zeroRecords: 0
                }), "overview");

                this.getView().setModel(new JSONModel({
                    results: []
                }), "stock");

                this.getView().setModel(new JSONModel({
                    storageLocations: [
                        { key: "", text: "All Storage Locations" }
                    ]
                }), "filters");

                this._loadAvailabilityData();
            },

            _loadAvailabilityData: async function () {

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
                            $select: "ID,batchNumber,unrestrictedQty,reservedQty,material_ID,plant_ID,storageLocation_ID"
                        }
                    );

                    var aContexts = await oBinding.requestContexts(0, 1000);

                    this._allStock = aContexts.map(function (oContext) {

                        var oData = oContext.getObject();

                        var nUnrestricted = Number(oData.unrestrictedQty || 0);
                        var nReserved = Number(oData.reservedQty || 0);
                        var nAvailable = nUnrestricted - nReserved;

                        oData.availableQty = nAvailable.toFixed(3);

                        if (nAvailable > 0) {
                            oData.availabilityState = "Success";
                            oData.availabilityText = "Available";
                        } else if (nAvailable === 0) {
                            oData.availabilityState = "Warning";
                            oData.availabilityText = "No Availability";
                        } else {
                            oData.availabilityState = "Error";
                            oData.availabilityText = "Check Stock";
                        }

                        return oData;
                    });

                    await this._loadMasterData();

                    this._updateOverview();
                    this._updateFilterOptions();
                    this._applyFilters();

                    MessageToast.show("Stock availability loaded.");

                } catch (oError) {

                    console.error("Stock availability error:", oError);

                    MessageBox.error(
                        "Unable to load stock availability. Check the browser console."
                    );
                }
            },

            _loadMasterData: async function () {

                var oModel = this.getOwnerComponent().getModel();

                var aRequests = [
                    {
                        path: "/Materials",
                        displayField: "materialCode",
                        map: {}
                    },
                    {
                        path: "/Plants",
                        displayField: "plantName",
                        map: {}
                    },
                    {
                        path: "/StorageLocations",
                        displayField: "locationName",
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
                });
            },

            _updateOverview: function () {

                var nTotalAvailable = 0;
                var nZeroRecords = 0;

                this._allStock.forEach(function (oStock) {

                    var nAvailable = Number(oStock.availableQty);

                    nTotalAvailable += nAvailable;

                    if (nAvailable === 0) {
                        nZeroRecords++;
                    }
                });

                this.getView().getModel("overview").setData({
                    totalRecords: this._allStock.length,
                    totalAvailable: nTotalAvailable.toFixed(3),
                    zeroRecords: nZeroRecords
                });
            },

            _updateFilterOptions: function () {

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

            onSearch: function (oEvent) {

                this._searchText =
                    oEvent.getParameter("newValue") ||
                    oEvent.getParameter("query") ||
                    "";

                this._applyFilters();
            },

            onFilterChange: function () {
                this._applyFilters();
            },

            _applyFilters: function () {

                var sSearch = this._searchText.toLowerCase();

                var sStorage =
                    this.byId("storageFilter").getSelectedKey();

                var aFilteredStock = this._allStock.filter(function (oStock) {

                    var bSearchMatch =
                        !sSearch ||
                        (oStock.materialName || "").toLowerCase().includes(sSearch) ||
                        (oStock.batchNumber || "").toLowerCase().includes(sSearch);

                    var bStorageMatch =
                        !sStorage ||
                        oStock.storageLocation_ID === sStorage;

                    return bSearchMatch && bStorageMatch;
                });

                var aAvailableStock = aFilteredStock.filter(function (oStock) {
                    return Number(oStock.availableQty) > 0;
                });

                this.getView().getModel("stock").setProperty(
                    "/results",
                    aAvailableStock
                );
            },

            onResetFilters: function () {

                this._searchText = "";

                this.byId("availabilitySearch").setValue("");
                this.byId("storageFilter").setSelectedKey("");

                this._applyFilters();
            },

            onRefresh: function () {
                this._loadAvailabilityData();
            }

        }
    );
});