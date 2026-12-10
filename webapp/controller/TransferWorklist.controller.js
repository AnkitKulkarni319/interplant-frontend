
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast"
], (Controller, JSONModel, Filter, FilterOperator, MessageToast) => {
    "use strict";

    return Controller.extend("warehouse.warehouseoperator.controller.TransferWorklist", {

        // Initialize Models
        onInit() {

            const detailsModel = new JSONModel({
                visible: false,
                transferNumber: "",
                status: ""
            });

            this.getView().setModel(detailsModel, "details");

            const itemsModel = new JSONModel({
                items: []
            });

            this.getView().setModel(itemsModel, "transferItems");

            // Initialize Filter Model
            const filtersModel = new JSONModel({
                selectedPlant: "ALL",
                selectedStorageLocation: "ALL",
                selectedStatus: "ALL",

                plants: [
                    {
                        key: "ALL",
                        text: "All Plants"
                    }
                ],

                storageLocations: [
                    {
                        key: "ALL",
                        text: "All Storage Locations"
                    }
                ],

                statuses: [
                    {
                        key: "ALL",
                        text: "All Statuses"
                    }
                ]
            });

            this.getView().setModel(filtersModel, "filters");

            // Store Original Worklist Data
            this._allTransfers = [];
            this._allStorageLocations = [];

        },

        // Handle Source Plant Change
        onSourcePlantChange(oEvent) {

            const filtersModel = this.getView().getModel("filters");

            const selectedPlant = oEvent.getSource().getSelectedKey();

            filtersModel.setProperty("/selectedPlant", selectedPlant);

            // Reset Storage Location Selection
            filtersModel.setProperty("/selectedStorageLocation", "ALL");

            // Update Storage Locations Based on Plant
            this._updateStorageLocationOptions(
                this._allStorageLocations,
                selectedPlant
            );

            this._applyWorklistFilters();

        },

        // Handle Storage Location and Status Filter Changes
        onWorklistFilterChange(oEvent) {

            const filtersModel = this.getView().getModel("filters");

            const selectedKey = oEvent.getSource().getSelectedKey();
            const controlId = oEvent.getSource().getId();

            if (controlId.includes("sourceLocationFilter")) {

                filtersModel.setProperty(
                    "/selectedStorageLocation",
                    selectedKey
                );

            } else if (controlId.includes("transferStatusFilter")) {

                filtersModel.setProperty(
                    "/selectedStatus",
                    selectedKey
                );

            }

            this._applyWorklistFilters();

        },

        // Reset All Worklist Filters
        onResetFilters() {

            const filtersModel = this.getView().getModel("filters");

            // Reset Source Plant
            filtersModel.setProperty("/selectedPlant", "ALL");

            // Reset Source Storage Location
            filtersModel.setProperty("/selectedStorageLocation", "ALL");

            // Reset Transfer Status
            filtersModel.setProperty("/selectedStatus", "ALL");

            // Reload All Storage Location Options
            this._updateStorageLocationOptions(
                this._allStorageLocations,
                "ALL"
            );

            // Display All Transfer Requests
            this._applyWorklistFilters();

            MessageToast.show("Filters cleared.");

        },

        // Update Storage Location Dropdown
        _updateStorageLocationOptions(locations, selectedPlant) {

            const filtersModel = this.getView().getModel("filters");

            const storageLocations = [
                {
                    key: "ALL",
                    text: "All Storage Locations"
                }
            ];

            locations.forEach((location) => {

                if (
                    selectedPlant === "ALL" ||
                    location.plant_ID === selectedPlant
                ) {

                    storageLocations.push({
                        key: location.ID,
                        text: location.locationName
                    });

                }

            });

            filtersModel.setProperty(
                "/storageLocations",
                storageLocations
            );

        },

        // Apply Worklist Filters
        _applyWorklistFilters() {

            const filtersModel = this.getView().getModel("filters");
            const worklistModel = this.getView().getModel("worklist");

            if (!worklistModel) {
                return;
            }

            const selectedPlant = filtersModel.getProperty("/selectedPlant");
            const selectedLocation = filtersModel.getProperty("/selectedStorageLocation");
            const selectedStatus = filtersModel.getProperty("/selectedStatus");

            let filteredTransfers = this._allTransfers;

            // Filter by Source Plant
            if (selectedPlant !== "ALL") {

                filteredTransfers = filteredTransfers.filter((transfer) => {
                    return transfer.sourcePlant_ID === selectedPlant;
                });

            }

            // Filter by Source Storage Location
            if (selectedLocation !== "ALL") {

                filteredTransfers = filteredTransfers.filter((transfer) => {
                    return transfer.sourceStorageLocation_ID === selectedLocation;
                });

            }

            // Filter by Transfer Status
            if (selectedStatus !== "ALL") {

                filteredTransfers = filteredTransfers.filter((transfer) => {
                    return transfer.status === selectedStatus;
                });

            }

            worklistModel.setProperty(
                "/transfers",
                filteredTransfers
            );

        },

        // Handle Transfer Row Selection
        async onTransferSelect(oEvent) {

            const oItem = oEvent.getParameter("listItem");

            if (!oItem) {
                return;
            }

            const oContext = oItem.getBindingContext("worklist");

            if (!oContext) {
                return;
            }

            const selectedTransfer = oContext.getObject();

            console.log("Selected Transfer:", selectedTransfer);

            await this.showSelectedTransfer(selectedTransfer);
        },

        // Display Selected Transfer Details
        async showSelectedTransfer(selectedTransfer) {

            const detailsModel = this.getView().getModel("details");

            detailsModel.setData({
                visible: true,
                ID: selectedTransfer.ID,
                transferNumber: selectedTransfer.transferNumber,
                status: selectedTransfer.status
            });

            await this.loadTransferItems(selectedTransfer.ID);
        },

        // Load Transfer Items for Selected Transfer
        async loadTransferItems(transferID) {

            const itemsModel = this.getView().getModel("transferItems");

            itemsModel.setData({
                items: []
            });

            try {

                const transferModel = this.getView().getModel();
                const inventoryModel = this.getView().getModel("inventory");

                // Load Transfer Items
                const filter = new Filter(
                    "transfer_ID",
                    FilterOperator.EQ,
                    transferID
                );

                const itemContexts = await transferModel
                    .bindList("/TransferItems", null, null, [filter])
                    .requestContexts(0, 100);

                const items = itemContexts.map((context) => {
                    return context.getObject();
                });

                // Load Materials
                const materialContexts = await inventoryModel
                    .bindList("/Materials")
                    .requestContexts(0, 1000);

                const materials = materialContexts.map((context) => {
                    return context.getObject();
                });

                // Material ID to Display Name Mapping
                const materialMap = {};

                materials.forEach((material) => {

                    materialMap[material.ID] =
                        material.materialCode + " - " + material.description;

                });

                // Prepare Transfer Items
                const displayItems = items.map((item) => {

                    return {
                        materialDisplay:
                            materialMap[item.material_ID] || item.material_ID,

                        batchNumber: item.batchNumber,
                        requestedQty: item.requestedQty,
                        dispatchedQty: item.dispatchedQty,
                        receivedQty: item.receivedQty,
                        damagedQty: item.damagedQty
                    };

                });

                console.log("Selected Transfer Items:", displayItems);

                itemsModel.setData({
                    items: displayItems
                });

            } catch (error) {

                console.error("Failed to load Transfer Items:", error);

                MessageToast.show("Failed to load Transfer Items.");

            }
        },

        // Load Transfer Requests
      

async loadTransferRequests() {

    console.log("Loading transfer requests...");

    const transferModel = this.getView().getModel();

    if (!transferModel) {
        MessageToast.show("Transfer model is not available.");
        return;
    }

    try {

        // Load Transfer Requests with names from backend
        const transferContexts = await transferModel
            .bindList("/TransferRequests")
            .requestContexts(0, 100);

        const transfers = transferContexts.map((context) => {
            return context.getObject();
        });

        // Prepare Worklist Data
        const worklistData = transfers.map((transfer) => {

            return {

                ID: transfer.ID,

                transferNumber: transfer.transferNumber,

                status: transfer.status,

                // Retain IDs for filtering
                sourcePlant_ID: transfer.sourcePlant_ID,
                sourceStorageLocation_ID: transfer.sourceStorageLocation_ID,

                // Names returned by backend virtual fields
                sourcePlantName:
                    transfer.sourcePlantName || transfer.sourcePlant_ID,

                destinationPlantName:
                    transfer.destinationPlantName || transfer.destinationPlant_ID,

                sourceStorageLocationName:
                    transfer.sourceStorageLocationName ||
                    transfer.sourceStorageLocation_ID,

                destinationStorageLocationName:
                    transfer.destinationStorageLocationName ||
                    transfer.destinationStorageLocation_ID

            };

        });

        console.log("Mapped Worklist Data:", worklistData);

        // Store Original Data
        this._allTransfers = worklistData;

        // Load Storage Locations for filter options
        const inventoryModel = this.getView().getModel("inventory");

        const locationContexts = await inventoryModel
            .bindList("/StorageLocations")
            .requestContexts(0, 100);

        this._allStorageLocations = locationContexts.map((context) => {
            return context.getObject();
        });

        // Prepare Filter Dropdowns
        const filtersModel = this.getView().getModel("filters");

        const plantOptions = [
            {
                key: "ALL",
                text: "All Plants"
            }
        ];

        // Use only plants returned by the restricted Inventory API
        const plantContexts = await inventoryModel
            .bindList("/Plants")
            .requestContexts(0, 100);

        const plants = plantContexts.map((context) => {
            return context.getObject();
        });

        plants.forEach((plant) => {

            plantOptions.push({
                key: plant.ID,
                text: plant.plantName
            });

        });

        filtersModel.setProperty("/plants", plantOptions);

        // Validate Selected Plant
        let selectedPlant = filtersModel.getProperty("/selectedPlant");

        const plantExists = plantOptions.some((plant) => {
            return plant.key === selectedPlant;
        });

        if (!plantExists) {
            selectedPlant = "ALL";
            filtersModel.setProperty("/selectedPlant", "ALL");
        }

        // Update Storage Location Options
        this._updateStorageLocationOptions(
            this._allStorageLocations,
            selectedPlant
        );

        // Validate Selected Storage Location
        const storageOptions = filtersModel.getProperty("/storageLocations");

        const selectedLocation = filtersModel.getProperty("/selectedStorageLocation");

        const locationExists = storageOptions.some((location) => {
            return location.key === selectedLocation;
        });

        if (!locationExists) {
            filtersModel.setProperty("/selectedStorageLocation", "ALL");
        }

        // Prepare Status Options
        const statusOptions = [
            {
                key: "ALL",
                text: "All Statuses"
            }
        ];

        transfers.forEach((transfer) => {

            if (
                transfer.status &&
                !statusOptions.some((status) => {
                    return status.key === transfer.status;
                })
            ) {

                statusOptions.push({
                    key: transfer.status,
                    text: transfer.status
                });

            }

        });

        filtersModel.setProperty("/statuses", statusOptions);

        // Validate Selected Status
        const selectedStatus = filtersModel.getProperty("/selectedStatus");

        const statusExists = statusOptions.some((status) => {
            return status.key === selectedStatus;
        });

        if (!statusExists) {
            filtersModel.setProperty("/selectedStatus", "ALL");
        }

        // Set Worklist Model
        const worklistModel = new JSONModel({
            transfers: worklistData
        });

        this.getView().setModel(worklistModel, "worklist");

        // Apply Selected Filters
        this._applyWorklistFilters();

    } catch (error) {

        console.error("Failed to load transfer requests:", error);

        MessageToast.show("Failed to refresh Transfer Worklist.");

    }

}



    });
});
