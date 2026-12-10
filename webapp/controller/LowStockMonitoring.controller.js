
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend(
        "warehouse.readonlyplanner.readonlyplanner.controller.LowStockMonitoring",
        {

            onInit: function () {

                this._allLowStock = [];
                this._searchText = "";

                this.getView().setModel(new JSONModel({
                    totalRecords: 0,
                    results: []
                }), "lowStock");

                this._loadLowStock();
            },

         
_loadLowStock: async function () {

    var oModel = this.getOwnerComponent().getModel();

    if (!oModel) {
        MessageBox.error("InventoryService model was not found.");
        return;
    }

    this.getView().setBusy(true);

    try {

        var oFunction = oModel.bindContext(
            "/getLowStock(...)"
        );

        await oFunction.execute();

        var oResult = oFunction.getBoundContext().getObject();

        var aResults = [];

        if (Array.isArray(oResult)) {
            aResults = oResult;
        } else if (oResult && Array.isArray(oResult.value)) {
            aResults = oResult.value;
        } else if (oResult && Array.isArray(oResult.results)) {
            aResults = oResult.results;
        }

        this._allLowStock = aResults;

        await this._loadMasterData();

        this._applySearch();

        this.getView().getModel("lowStock").setProperty(
            "/totalRecords",
            this._allLowStock.length
        );

        this.getView().setBusy(false);

        MessageToast.show("Low stock records loaded.");

    } catch (oError) {

        console.error("Low stock loading error:", oError);

        this.getView().setBusy(false);

        MessageBox.error(
            "Unable to load low stock records. Check the browser console."
        );
    }
},


            _loadMasterData: async function () {

                var oModel = this.getOwnerComponent().getModel();

                var aRequests = [
                    {
                        path: "/Materials",
                        foreignKey: "material_ID",
                        displayField: "materialCode",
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

                this._allLowStock.forEach(function (oStock) {

                    oStock.materialName =
                        aRequests[0].map[oStock.material_ID] ||
                        oStock.material_ID || "";

                    oStock.plantName =
                        aRequests[1].map[oStock.plant_ID] ||
                        oStock.plant_ID || "";

                    oStock.storageLocationName =
                        aRequests[2].map[oStock.storageLocation_ID] ||
                        oStock.storageLocation_ID || "";

                    var nUnrestricted = Number(oStock.unrestrictedQty || 0);
                    var nReserved = Number(oStock.reservedQty || 0);

                    oStock.availableQty =
                        (nUnrestricted - nReserved).toFixed(3);
                });
            },

            onSearch: function (oEvent) {

                this._searchText =
                    oEvent.getParameter("newValue") || "";

                this._applySearch();
            },

            _applySearch: function () {

                var sSearch = this._searchText.toLowerCase();

                var aFiltered = this._allLowStock.filter(function (oStock) {

                    return (
                        !sSearch ||
                        (oStock.materialName || "").toLowerCase().includes(sSearch) ||
                        (oStock.batchNumber || "").toLowerCase().includes(sSearch)
                    );
                });

                this.getView().getModel("lowStock").setProperty(
                    "/results",
                    aFiltered
                );
            },

            onRefresh: function () {

                this._searchText = "";

                this.byId("lowStockSearch").setValue("");

                this._loadLowStock();
            }

        }
    );
});
