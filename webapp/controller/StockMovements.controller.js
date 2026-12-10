
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend(
        "interplant.inventorycontroller.inventorycontroller.controller.StockMovements",
        {
            onInit: function () {
                var oViewModel = new JSONModel({
                    items: [],
                    allItems: [],
                    movementTypes: [],
                    stockCategories: [],
                    movementReasons: [],
                    showFilters: true
                });

                this.getView().setModel(oViewModel, "stockMovements");

                this._loadStockMovements();
            },

            _loadStockMovements: async function () {
                var oModel = this.getOwnerComponent().getModel();

                try {
                    var oListBinding = oModel.bindList(
                        "/StockMovements",
                        undefined,
                        undefined,
                        undefined,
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
                                movementReason: {
                                    $select: [
                                        "reasonCode",
                                        "description"
                                    ]
                                }
                            },
                            $select: [
                                "movementType",
                                "stockCategory",
                                "quantity",
                                "batchNumber",
                                "referenceNumber",
                                "createdAt",
                                "material",
                                "plant",
                                "movementReason"
                            ]
                        }
                    );

                    var aContexts =
                        await oListBinding.requestContexts(0, 1000);

                    var aMovements = aContexts.map(function (oContext) {
                        var oMovement = oContext.getObject();

                        return {
                            movementDate: oMovement.createdAt ?
                                new Date(oMovement.createdAt).toLocaleString() : "",

                            materialDescription: oMovement.material ?
                                oMovement.material.description : "",

                            plantCode: oMovement.plant ?
                                oMovement.plant.plantCode : "",

                            batchNumber: oMovement.batchNumber || "",

                            movementType: oMovement.movementType || "",

                            quantity: oMovement.quantity,

                            stockCategory: oMovement.stockCategory || "",

                            movementReason: oMovement.movementReason ?
                                oMovement.movementReason.description : "",

                            referenceNumber: oMovement.referenceNumber || ""
                        };
                    });

                    aMovements.sort(function (a, b) {
                        return new Date(b.movementDate) -
                            new Date(a.movementDate);
                    });

                    var oViewModel =
                        this.getView().getModel("stockMovements");

                    oViewModel.setProperty("/allItems", aMovements);
                    oViewModel.setProperty("/items", aMovements);

                    oViewModel.setProperty(
                        "/movementTypes",
                        this._getUniqueValues(aMovements, "movementType")
                    );

                    oViewModel.setProperty(
                        "/stockCategories",
                        this._getUniqueValues(aMovements, "stockCategory")
                    );

                    oViewModel.setProperty(
                        "/movementReasons",
                        this._getUniqueValues(aMovements, "movementReason")
                    );

                    this._resetSelectedFilters();

                } catch (oError) {
                    MessageBox.error(
                        "Unable to load stock movements: " + oError.message
                    );
                }
            },

            _getUniqueValues: function (aItems, sProperty) {
                var aValues = [];
                var aOptions = [
                    { key: "", text: "All" }
                ];

                aItems.forEach(function (oItem) {
                    var sValue = oItem[sProperty];

                    if (sValue && aValues.indexOf(sValue) === -1) {
                        aValues.push(sValue);
                    }
                });

                aValues.sort();

                aValues.forEach(function (sValue) {
                    aOptions.push({
                        key: sValue,
                        text: sValue
                    });
                });

                return aOptions;
            },

            onFilterChange: function () {
                var oView = this.getView();
                var oViewModel =
                    oView.getModel("stockMovements");

                var aAllItems =
                    oViewModel.getProperty("/allItems");

                var sMovementType =
                    oView.byId("movementTypeFilter").getSelectedKey();

                var sStockCategory =
                    oView.byId("stockCategoryFilter").getSelectedKey();

                var sMovementReason =
                    oView.byId("movementReasonFilter").getSelectedKey();

                var aFilteredItems = aAllItems.filter(function (oItem) {
                    return (
                        (!sMovementType ||
                            oItem.movementType === sMovementType) &&

                        (!sStockCategory ||
                            oItem.stockCategory === sStockCategory) &&

                        (!sMovementReason ||
                            oItem.movementReason === sMovementReason)
                    );
                });

                oViewModel.setProperty("/items", aFilteredItems);
            },

            _resetSelectedFilters: function () {
                var oView = this.getView();

                oView.byId("movementTypeFilter").setSelectedKey("");
                oView.byId("stockCategoryFilter").setSelectedKey("");
                oView.byId("movementReasonFilter").setSelectedKey("");
            },

            onResetFilters: function () {
                var oView = this.getView();
                var oViewModel =
                    oView.getModel("stockMovements");

                this._resetSelectedFilters();

                oViewModel.setProperty(
                    "/items",
                    oViewModel.getProperty("/allItems")
                );

                MessageToast.show("Filters reset");
            },

            onToggleFilters: function () {
                var oViewModel =
                    this.getView().getModel("stockMovements");

                var bShowFilters =
                    oViewModel.getProperty("/showFilters");

                oViewModel.setProperty(
                    "/showFilters",
                    !bShowFilters
                );
            },

            onRefresh: function () {
                this._loadStockMovements();
                MessageToast.show("Refreshing stock movements");
            }
        }
    );
});
