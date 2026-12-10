
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, Filter, FilterOperator) {
    "use strict";

    return Controller.extend(
        "interplant.inventorycontroller.inventorycontroller.controller.StockOverview",
        {

            // Available Quantity Formatter
            formatAvailableQuantity: function (unrestrictedQty, reservedQty) {
                var iUnrestricted = unrestrictedQty || 0;
                var iReserved = reservedQty || 0;

                return iUnrestricted - iReserved;
            },


// Refresh Stock Data
onRefresh: function () {
    var oBinding = this.byId("stockTable").getBinding("items");

    if (oBinding) {
        oBinding.refresh();
    }
},

            // Show / Hide Filters
            onToggleFilters: function () {
                var oFilterToolbar = this.byId("stockFilterToolbar");
                var oButton = this.byId("filterToggleButton");

                var bVisible = oFilterToolbar.getVisible();

                oFilterToolbar.setVisible(!bVisible);

                oButton.setText(
                    bVisible ? "Show Filters" : "Hide Filters"
                );
            },

            // Apply Filter Changes
            onFilterChange: function () {
                this._applyFilters();
            },

            // Apply Filters to Stock Table
            _applyFilters: function () {
                var oTable = this.byId("stockTable");
                var oBinding = oTable.getBinding("items");

                var sMaterial = this.byId("materialFilter").getSelectedKey();
                var sStorageLocation = this.byId("storageLocationFilter").getSelectedKey();

                var aFilters = [];

                if (sMaterial) {
                    aFilters.push(
                        new Filter(
                            "material_ID",
                            FilterOperator.EQ,
                            sMaterial
                        )
                    );
                }

                if (sStorageLocation) {
                    aFilters.push(
                        new Filter(
                            "storageLocation_ID",
                            FilterOperator.EQ,
                            sStorageLocation
                        )
                    );
                }

                oBinding.filter(aFilters);
            },

            // Reset Filters
            onResetFilters: function () {
                this.byId("materialFilter").setSelectedKey("");
                this.byId("storageLocationFilter").setSelectedKey("");

                this._applyFilters();
            }

        }
    );
});
