
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend(
        "interplant.inventorycontroller.inventorycontroller.controller.LowStockMonitoring",
        {

            onInit: function () {

                var oLowStockModel = new JSONModel({
                    items: []
                });

                oLowStockModel.setSizeLimit(1000);

                this.getView().setModel(oLowStockModel, "lowStock");

                this._loadLowStock();
            },

            // Load Low Stock Information
            _loadLowStock: async function () {

                try {

                    var oModel = this.getOwnerComponent().getModel();

                    if (!oModel) {
                        throw new Error("OData V4 model is not available.");
                    }

                    // Call existing getLowStock function
                    var oOperation = oModel.bindContext("/getLowStock(...)");

                    await oOperation.execute();

                    // Read function response
                    var oResult = await oOperation.getBoundContext().requestObject();

                    var aStockBalances = [];

                    if (Array.isArray(oResult)) {

                        aStockBalances = oResult;

                    } else if (oResult && Array.isArray(oResult.value)) {

                        aStockBalances = oResult.value;

                    } else {

                        console.error("getLowStock response:", oResult);

                        throw new Error(
                            "Unexpected response format from getLowStock()."
                        );

                    }

                    // Load master data
                    var aResults = await Promise.all([
                        this._readEntitySet("/Materials"),
                        this._readEntitySet("/Plants"),
                        this._readEntitySet("/StorageLocations")
                    ]);

                    var aMaterials = aResults[0];
                    var aPlants = aResults[1];
                    var aStorageLocations = aResults[2];

                    // Create lookup maps
                    var oMaterialMap = {};
                    var oPlantMap = {};
                    var oStorageLocationMap = {};

                    aMaterials.forEach(function (oMaterial) {
                        oMaterialMap[oMaterial.ID] = oMaterial;
                    });

                    aPlants.forEach(function (oPlant) {
                        oPlantMap[oPlant.ID] = oPlant;
                    });

                    aStorageLocations.forEach(function (oLocation) {
                        oStorageLocationMap[oLocation.ID] = oLocation;
                    });

                    // Prepare low-stock table data
                    var aLowStockItems = [];

                    aStockBalances.forEach(function (oStock) {

                        var oMaterial = oMaterialMap[oStock.material_ID];
                        var oPlant = oPlantMap[oStock.plant_ID];
                        var oLocation = oStorageLocationMap[oStock.storageLocation_ID];

                        if (!oMaterial) {
                            return;
                        }

                        var iAvailableQty =
                            Number(oStock.unrestrictedQty || 0) -
                            Number(oStock.reservedQty || 0);

                        var iSafetyStock =
                            Number(oMaterial.safetyStock || 0);

                        var sStatus = "Low Stock";
                        var sStatusState = "Warning";

                        if (iAvailableQty <= 0) {

                            sStatus = "Out of Stock";
                            sStatusState = "Error";

                        } else if (iAvailableQty <= iSafetyStock) {

                            sStatus = "Critical";
                            sStatusState = "Error";

                        }

                        aLowStockItems.push({

                            materialCode: oMaterial.materialCode,
                            materialDescription: oMaterial.description,

                            plantId: oStock.plant_ID,
                            plantName: oPlant ? oPlant.plantName : "",

                            storageLocationName: oLocation ?
                                oLocation.locationName : "",

                            reorderLevel: Number(oMaterial.reorderLevel || 0),
                            safetyStock: iSafetyStock,

                            availableQty: iAvailableQty,

                            status: sStatus,
                            statusState: sStatusState

                        });

                    });

                    // Update table data directly (no filters)
                    this.getView().getModel("lowStock").setProperty(
                        "/items",
                        aLowStockItems
                    );

                } catch (oError) {

                    console.error("Low Stock Monitoring Error:", oError);

                    MessageBox.error(
                        "Failed to load low stock information: " +
                        oError.message
                    );

                }

            },

            // Read OData Entity Set
            _readEntitySet: async function (sPath) {

                var oModel = this.getOwnerComponent().getModel();

                if (!oModel) {
                    throw new Error("OData V4 model is not available.");
                }

                var oListBinding = oModel.bindList(sPath);

                var aContexts = await oListBinding.requestContexts(0, 1000);

                return aContexts.map(function (oContext) {
                    return oContext.getObject();
                });

            },

            // Refresh Low Stock Information
            onRefresh: async function () {

                MessageToast.show("Refreshing low stock information");

                await this._loadLowStock();

            }

        }
    );
});
