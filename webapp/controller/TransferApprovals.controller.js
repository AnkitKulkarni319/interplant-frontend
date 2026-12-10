
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Item",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (
    Controller,
    Item,
    Filter,
    FilterOperator
) {
    "use strict";

    return Controller.extend(
        "interplant.stock.storemanager.storemanager.controller.TransferApprovals",
        {
            onInit: function () {
                this._plantMap = {};
                this._locationMap = {};

                this._loadMasterData();

                this._applyFilters();
            },

            _readEntitySet: function (sPath, aFields) {
                var oModel =
                    this.getOwnerComponent().getModel("inventory");

                var oBinding = oModel.bindList(
                    sPath,
                    undefined,
                    undefined,
                    undefined,
                    {
                        $select: aFields
                    }
                );

                return oBinding.requestContexts(0, 1000);
            },

         
_loadMasterData: function () {
    Promise.all([
        this._readEntitySet(
            "/Plants",
            ["ID", "plantCode", "plantName"]
        ),
        this._readEntitySet(
            "/DestinationPlants",
            ["ID", "plantCode", "plantName"]
        ),
        this._readEntitySet(
            "/StorageLocations",
            ["ID", "locationCode", "locationName"]
        ),
        this._readEntitySet(
            "/DestinationStorageLocations",
            ["ID", "locationCode", "locationName"]
        )
    ]).then(function (aResults) {
        var aSourcePlants = aResults[0];
        var aDestinationPlants = aResults[1];
        var aSourceLocations = aResults[2];
        var aDestinationLocations = aResults[3];

        // Populate plant names
        aSourcePlants.concat(aDestinationPlants).forEach(function (oContext) {
            var sID = oContext.getProperty("ID");

            this._plantMap[sID] =
                oContext.getProperty("plantCode") +
                " - " +
                oContext.getProperty("plantName");
        }.bind(this));

        // Populate location names
        aSourceLocations.concat(aDestinationLocations).forEach(function (oContext) {
            var sID = oContext.getProperty("ID");

            this._locationMap[sID] =
                oContext.getProperty("locationCode") +
                " - " +
                oContext.getProperty("locationName");
        }.bind(this));

        // Source plant filter
        aSourcePlants.forEach(function (oContext) {
            this.byId("sourcePlantFilter").addItem(
                new Item({
                    key: oContext.getProperty("ID"),
                    text: this._plantMap[oContext.getProperty("ID")]
                })
            );
        }.bind(this));

        // Destination plant filter
        aDestinationPlants.forEach(function (oContext) {
            this.byId("destinationPlantFilter").addItem(
                new Item({
                    key: oContext.getProperty("ID"),
                    text: this._plantMap[oContext.getProperty("ID")]
                })
            );
        }.bind(this));

        this.onApprovalsUpdateFinished();

    }.bind(this)).catch(function (oError) {
        console.error(
            "Unable to load approval master data:",
            oError
        );
    });
},

            // Toggle Filter Bar Visibility
            onToggleFilters: function () {
                var oFilterContent =
                    this.byId("filterContent");

                var oToggleButton =
                    this.byId("filterToggleButton");

                var bVisible =
                    oFilterContent.getVisible();

                oFilterContent.setVisible(!bVisible);

                oToggleButton.setIcon(
                    bVisible
                        ? "sap-icon://slim-arrow-down"
                        : "sap-icon://slim-arrow-up"
                );

                oToggleButton.setTooltip(
                    bVisible
                        ? "Show Filters"
                        : "Hide Filters"
                );
            },

            // Apply Filters
            onFilterChange: function () {
                this._applyFilters();
            },

            _applyFilters: function () {
                var aFilters = [];

                var sTransferNumber =
                    this.byId("transferNumberFilter")
                        .getValue().trim();

                var sSourcePlant =
                    this.byId("sourcePlantFilter")
                        .getSelectedKey();

                var sDestinationPlant =
                    this.byId("destinationPlantFilter")
                        .getSelectedKey();

                var sStatus =
                    this.byId("transferStatusFilter")
                        .getSelectedKey();

                // Transfer Number
                if (sTransferNumber) {
                    aFilters.push(
                        new Filter(
                            "transferNumber",
                            FilterOperator.Contains,
                            sTransferNumber
                        )
                    );
                }

                // Source Plant
                if (sSourcePlant) {
                    aFilters.push(
                        new Filter(
                            "sourcePlant_ID",
                            FilterOperator.EQ,
                            sSourcePlant
                        )
                    );
                }

                // Destination Plant
                if (sDestinationPlant) {
                    aFilters.push(
                        new Filter(
                            "destinationPlant_ID",
                            FilterOperator.EQ,
                            sDestinationPlant
                        )
                    );
                }

                // Transfer Status
                if (sStatus && sStatus !== "ALL") {
                    aFilters.push(
                        new Filter(
                            "status",
                            FilterOperator.EQ,
                            sStatus
                        )
                    );
                }

                var oBinding =
                    this.byId("approvalTable")
                        .getBinding("items");

                if (oBinding) {
                    oBinding.filter(aFilters);
                }
            },

            // Reset Filters
            onResetFilters: function () {
                this.byId("transferNumberFilter").setValue("");

                this.byId("sourcePlantFilter").setSelectedKey("");

                this.byId("destinationPlantFilter").setSelectedKey("");

                this.byId("transferStatusFilter").setSelectedKey(
                    "PENDING_APPROVAL"
                );

                this._applyFilters();
            },

            // Update Plant and Storage Location Names
            onApprovalsUpdateFinished: function () {
                var aItems =
                    this.byId("approvalTable").getItems();

                aItems.forEach(function (oItem) {
                    var oContext =
                        oItem.getBindingContext();

                    if (!oContext) {
                        return;
                    }

                    var aCells = oItem.getCells();

                    var sSourcePlant =
                        oContext.getProperty("sourcePlant_ID");

                    var sSourceLocation =
                        oContext.getProperty(
                            "sourceStorageLocation_ID"
                        );

                    var sDestinationPlant =
                        oContext.getProperty(
                            "destinationPlant_ID"
                        );

                    var sDestinationLocation =
                        oContext.getProperty(
                            "destinationStorageLocation_ID"
                        );

                    if (this._plantMap[sSourcePlant]) {
                        aCells[1].setText(
                            this._plantMap[sSourcePlant]
                        );
                    }

                    if (this._locationMap[sSourceLocation]) {
                        aCells[2].setText(
                            this._locationMap[sSourceLocation]
                        );
                    }

                    if (this._plantMap[sDestinationPlant]) {
                        aCells[3].setText(
                            this._plantMap[sDestinationPlant]
                        );
                    }

                    if (this._locationMap[sDestinationLocation]) {
                        aCells[4].setText(
                            this._locationMap[sDestinationLocation]
                        );
                    }

                }.bind(this));
            },

            // Refresh Table
            onRefresh: function () {
                var oBinding =
                    this.byId("approvalTable")
                        .getBinding("items");

                if (oBinding) {
                    oBinding.refresh();
                }
            },

            // View Transfer Details
            onViewDetails: function (oEvent) {
                var oContext =
                    oEvent.getSource().getBindingContext();

                var sTransferID =
                    oContext.getProperty("ID");

                this.getOwnerComponent()
                    .getRouter()
                    .navTo("TransferApprovalDetails", {
                        transferID: sTransferID
                    });
            },

            // Back Navigation
            onBack: function () {
                this.getOwnerComponent()
                    .getRouter()
                    .navTo("StoreManagerHome");
            }
        }
    );
});
